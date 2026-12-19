const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const fs = require("fs");
const Module = require("module");
const path = require("path");
const test = require("node:test");
const ts = require("typescript");

function loadTsModule(relativePath) {
  const filename = path.join(process.cwd(), relativePath);
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename,
  });
  const mod = new Module(filename, module);

  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod._compile(outputText, filename);

  return mod.exports;
}

const originalTsLoader = require.extensions[".ts"];
const originalModuleLoad = Module._load;

require.extensions[".ts"] = function loadTypeScriptModule(mod, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename,
  });

  mod._compile(outputText, filename);
};

Module._load = function loadModule(request, parent, isMain) {
  if (request === "server-only") {
    return {};
  }

  return originalModuleLoad.call(this, request, parent, isMain);
};

function requireFreshTsModule(relativePath) {
  const filename = path.join(process.cwd(), relativePath);

  delete require.cache[require.resolve(filename)];

  return require(filename);
}

test.after(() => {
  if (originalTsLoader) {
    require.extensions[".ts"] = originalTsLoader;
  } else {
    delete require.extensions[".ts"];
  }

  Module._load = originalModuleLoad;
});

const {
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  createAdminSessionCookieValue,
  getAdminAccessDecision,
  getAdminSessionCookieOptions,
  isAdminPasswordValid,
  validateAdminSessionCookieValue,
} = loadTsModule("app/lib/adminAuthCore.ts");

const { getDuplicatePairIds } = loadTsModule("app/lib/duplicates.ts");
const {
  findPotentialDuplicate,
  productNameSimilarity,
} = loadTsModule("app/lib/productMatchGuard.ts");

const nowMs = Date.now();
const secret = "test-session-secret";
const adminToken = "test-admin-password";

function validCookie() {
  return createAdminSessionCookieValue({ secret, nowMs });
}

function signedCookie(payload, cookieSecret = secret) {
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", cookieSecret)
    .update(encodedPayload)
    .digest("base64url");

  return `${encodedPayload}.${signature}`;
}

async function withEnv(values, callback) {
  const previous = {};

  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];

    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  try {
    return await callback();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

function loginRequest(password) {
  return new Request("https://supplementscout.test/admin/login/session", {
    method: "POST",
    body: new URLSearchParams({ password }),
  });
}

function logoutRequest(cookieValue) {
  return {
    url: "https://supplementscout.test/admin/logout",
    cookies: {
      get(name) {
        return name === ADMIN_SESSION_COOKIE_NAME
          ? { name, value: cookieValue }
          : undefined;
      },
    },
  };
}

test("unauthenticated admin page request is blocked", () => {
  assert.equal(
    getAdminAccessDecision({
      pathname: "/admin/duplicates",
      method: "GET",
      cookieValue: undefined,
      secret,
    }),
    "redirect"
  );
});

test("unauthenticated admin POST request is blocked", () => {
  assert.equal(
    getAdminAccessDecision({
      pathname: "/admin/duplicates/merge",
      method: "POST",
      cookieValue: undefined,
      secret,
    }),
    "unauthorized"
  );
});

test("valid login creates an authenticated session cookie", () => {
  assert.equal(isAdminPasswordValid(adminToken, adminToken), true);

  const cookie = validCookie();
  const result = validateAdminSessionCookieValue(cookie, { secret, nowMs });

  assert.equal(result.ok, true);
  assert.equal(cookie.includes(adminToken), false);
});

test("invalid password does not create a cookie", () => {
  assert.equal(isAdminPasswordValid("wrong-password", adminToken), false);
});

test("missing ADMIN_TOKEN fails closed", () => {
  assert.equal(isAdminPasswordValid(adminToken, undefined), false);
  assert.equal(isAdminPasswordValid(adminToken, ""), false);
});

test("expired cookie is rejected", () => {
  const cookie = validCookie();
  const result = validateAdminSessionCookieValue(cookie, {
    secret,
    nowMs: nowMs + ADMIN_SESSION_MAX_AGE_SECONDS * 1000 + 1,
  });

  assert.deepEqual(result, { ok: false, reason: "expired" });
});

test("wrong cookie version is rejected", () => {
  const cookie = signedCookie({
    v: 2,
    exp: nowMs + ADMIN_SESSION_MAX_AGE_SECONDS * 1000,
  });
  const result = validateAdminSessionCookieValue(cookie, { secret, nowMs });

  assert.deepEqual(result, { ok: false, reason: "wrong_version" });
});

test("generic malformed cookie is rejected", () => {
  assert.deepEqual(
    validateAdminSessionCookieValue("not-a-cookie", { secret, nowMs }),
    { ok: false, reason: "malformed_cookie" }
  );
});

test("modified cookie payload is rejected", () => {
  const cookie = validCookie();
  const [payload, signature] = cookie.split(".");
  const changedPayload = Buffer.from(
    JSON.stringify({ v: 1, exp: nowMs + 10_000_000 })
  ).toString("base64url");
  const result = validateAdminSessionCookieValue(
    `${changedPayload}.${signature}`,
    { secret, nowMs }
  );

  assert.notEqual(changedPayload, payload);
  assert.deepEqual(result, { ok: false, reason: "bad_signature" });
});

test("modified signature is rejected", () => {
  const cookie = validCookie();
  const [payload] = cookie.split(".");
  const result = validateAdminSessionCookieValue(`${payload}.bad-signature`, {
    secret,
    nowMs,
  });

  assert.deepEqual(result, { ok: false, reason: "bad_signature" });
});

test("missing ADMIN_SESSION_SECRET fails safely", () => {
  assert.throws(
    () => createAdminSessionCookieValue({ secret: undefined, nowMs }),
    /ADMIN_SESSION_SECRET/
  );
  assert.deepEqual(validateAdminSessionCookieValue(validCookie(), {
    secret: undefined,
    nowMs,
  }), { ok: false, reason: "missing_secret" });
});

test("authenticated request reaches the admin route", () => {
  assert.equal(
    getAdminAccessDecision({
      pathname: "/admin/duplicates",
      method: "GET",
      cookieValue: validCookie(),
      secret,
    }),
    "allow"
  );
  assert.equal(
    getAdminAccessDecision({
      pathname: "/admin/catalog-health",
      method: "GET",
      cookieValue: validCookie(),
      secret,
    }),
    "allow"
  );
});

test("proxy allows only exact admin login routes without a session", () => {
  assert.equal(
    getAdminAccessDecision({
      pathname: "/admin/login",
      method: "GET",
      cookieValue: undefined,
      secret,
    }),
    "allow"
  );
  assert.equal(
    getAdminAccessDecision({
      pathname: "/admin/login/session",
      method: "POST",
      cookieValue: undefined,
      secret,
    }),
    "allow"
  );
  assert.equal(
    getAdminAccessDecision({
      pathname: "/admin/login/anything",
      method: "GET",
      cookieValue: undefined,
      secret,
    }),
    "redirect"
  );
  assert.equal(
    getAdminAccessDecision({
      pathname: "/admin/login/session/anything",
      method: "GET",
      cookieValue: undefined,
      secret,
    }),
    "redirect"
  );
});

test("logout clears the cookie with the admin cookie settings", () => {
  const options = getAdminSessionCookieOptions(true);

  assert.equal(ADMIN_SESSION_COOKIE_NAME, "__ss_admin_session");
  assert.equal(options.httpOnly, true);
  assert.equal(options.secure, true);
  assert.equal(options.sameSite, "lax");
  assert.equal(options.path, "/admin");
  assert.equal(options.maxAge, ADMIN_SESSION_MAX_AGE_SECONDS);
});

test("actual invalid login route response does not set a session cookie", async () => {
  await withEnv(
    {
      ADMIN_TOKEN: adminToken,
      ADMIN_SESSION_SECRET: secret,
      NODE_ENV: "production",
    },
    async () => {
      const { POST } = requireFreshTsModule("app/admin/login/session/route.ts");
      const response = await POST(loginRequest("wrong-password"));

      assert.equal(response.status, 303);
      assert.equal(response.headers.get("set-cookie"), null);
      assert.equal(
        response.headers.get("location"),
        "https://supplementscout.test/admin/login?error=1"
      );
    }
  );
});

test("actual valid login route response sets the secure admin session cookie", async () => {
  await withEnv(
    {
      ADMIN_TOKEN: adminToken,
      ADMIN_SESSION_SECRET: secret,
      NODE_ENV: "production",
    },
    async () => {
      const { POST } = requireFreshTsModule("app/admin/login/session/route.ts");
      const response = await POST(loginRequest(adminToken));
      const setCookie = response.headers.get("set-cookie") || "";

      assert.equal(response.status, 303);
      assert.match(setCookie, new RegExp(`^${ADMIN_SESSION_COOKIE_NAME}=`));
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /Path=\/admin/i);
      assert.match(setCookie, /Max-Age=28800/i);
      assert.match(setCookie, /SameSite=Lax/i);
      assert.match(setCookie, /Secure/i);
      assert.equal(setCookie.includes(adminToken), false);
    }
  );
});

test("actual logout route clears the same admin session cookie", async () => {
  await withEnv(
    {
      ADMIN_SESSION_SECRET: secret,
      NODE_ENV: "production",
    },
    async () => {
      const { POST } = requireFreshTsModule("app/admin/logout/route.ts");
      const response = await POST(logoutRequest(validCookie()));
      const setCookie = response.headers.get("set-cookie") || "";

      assert.equal(response.status, 303);
      assert.match(setCookie, new RegExp(`^${ADMIN_SESSION_COOKIE_NAME}=`));
      assert.match(setCookie, /Path=\/admin/i);
      assert.match(setCookie, /Max-Age=0/i);
    }
  );
});

test("raw ADMIN_TOKEN is never stored in the cookie", () => {
  assert.equal(validCookie().includes(adminToken), false);
});

test("query-string token alone no longer grants admin read access", () => {
  assert.equal(
    getAdminAccessDecision({
      pathname: "/admin/duplicates",
      method: "GET",
      cookieValue: undefined,
      secret,
    }),
    "redirect"
  );
});

test("no Supabase query runs before authentication on protected pages", () => {
  const duplicatePageSource = fs.readFileSync(
    path.join(process.cwd(), "app", "admin", "duplicates", "page.tsx"),
    "utf8"
  );
  const mergePreviewSource = fs.readFileSync(
    path.join(
      process.cwd(),
      "app",
      "admin",
      "duplicates",
      "merge-preview",
      "page.tsx"
    ),
    "utf8"
  );
  const outboundClicksSource = fs.readFileSync(
    path.join(process.cwd(), "app", "admin", "outbound-clicks", "page.tsx"),
    "utf8"
  );
  const catalogHealthSource = fs.readFileSync(
    path.join(process.cwd(), "app", "admin", "catalog-health", "page.tsx"),
    "utf8"
  );
  const productMatchingSource = fs.readFileSync(
    path.join(process.cwd(), "app", "admin", "product-matching", "page.tsx"),
    "utf8"
  );

  assert(
    duplicatePageSource.indexOf("await requireAdminPage()") <
      duplicatePageSource.indexOf(".from(")
  );
  assert(
    mergePreviewSource.indexOf("await requireAdminPage()") <
      mergePreviewSource.indexOf("getMergePreview(")
  );
  assert(
    outboundClicksSource.indexOf("await requireAdminPage()") <
      outboundClicksSource.indexOf('await import("../lib/outboundClicksReport")')
  );
  assert(
    catalogHealthSource.indexOf("await requireAdminPage()") <
      catalogHealthSource.indexOf('await import("../lib/catalogHealth")')
  );
  assert(
    productMatchingSource.indexOf("await requireAdminPage()") <
      productMatchingSource.indexOf(".from(")
  );
});

test("duplicate admin pages do not render raw error messages", () => {
  const duplicatePageSource = fs.readFileSync(
    path.join(process.cwd(), "app", "admin", "duplicates", "page.tsx"),
    "utf8"
  );
  const mergePreviewSource = fs.readFileSync(
    path.join(
      process.cwd(),
      "app",
      "admin",
      "duplicates",
      "merge-preview",
      "page.tsx"
    ),
    "utf8"
  );

  assert.equal(duplicatePageSource.includes("{error.message}"), false);
  assert.equal(duplicatePageSource.includes("{ignoredPairsError.message}"), false);
  assert.equal(duplicatePageSource.includes("{ignoredProductsError.message}"), false);
  assert.equal(mergePreviewSource.includes("error.message"), false);
  assert(duplicatePageSource.includes("Unable to load duplicate products."));
  assert(mergePreviewSource.includes("Unable to prepare merge preview."));
});

test("merge and duplicate decision routes authenticate before parsing, queries, and writes", () => {
  const routeSources = [
    {
      name: "ignore",
      source: fs.readFileSync(
        path.join(process.cwd(), "app", "admin", "duplicates", "ignore", "route.ts"),
        "utf8"
      ),
      orderedMarkers: ["requireAdminRoute(request)", "request.formData()", "supabaseAdmin"],
      writeMarker: ".upsert(",
    },
    {
      name: "defer",
      source: fs.readFileSync(
        path.join(process.cwd(), "app", "admin", "duplicates", "defer", "route.ts"),
        "utf8"
      ),
      orderedMarkers: ["requireAdminRoute(request)", "request.formData()", "supabaseAdmin"],
      writeMarker: ".upsert(",
    },
    {
      name: "batch",
      source: fs.readFileSync(
        path.join(process.cwd(), "app", "admin", "duplicates", "batch", "route.ts"),
        "utf8"
      ),
      orderedMarkers: ["requireAdminRoute(request)", "request.formData()", "supabaseAdmin"],
      writeMarker: ".upsert(",
    },
    {
      name: "restore",
      source: fs.readFileSync(
        path.join(process.cwd(), "app", "admin", "duplicates", "restore", "route.ts"),
        "utf8"
      ),
      orderedMarkers: ["requireAdminRoute(request)", "request.formData()", "supabaseAdmin"],
      writeMarker: ".delete()",
    },
    {
      name: "merge",
      source: fs.readFileSync(
        path.join(process.cwd(), "app", "admin", "duplicates", "merge", "route.ts"),
        "utf8"
      ),
      orderedMarkers: [
        "requireAdminRoute(request)",
        "request.formData()",
        "getMergePreview(",
        "supabaseAdmin.rpc",
      ],
      writeMarker: "supabaseAdmin.rpc",
    },
    {
      name: "product matching decision",
      source: fs.readFileSync(
        path.join(
          process.cwd(),
          "app",
          "admin",
          "product-matching",
          "decision",
          "route.ts"
        ),
        "utf8"
      ),
      orderedMarkers: ["requireAdminRoute(request)", "request.formData()", "supabaseAdmin"],
      writeMarker: ".update(",
    },
    {
      name: "product matching reopen",
      source: fs.readFileSync(
        path.join(
          process.cwd(),
          "app",
          "admin",
          "product-matching",
          "reopen",
          "route.ts"
        ),
        "utf8"
      ),
      orderedMarkers: ["requireAdminRoute(request)", "request.formData()", "supabaseAdmin"],
      writeMarker: ".update(",
    },
  ];

  for (const route of routeSources) {
    const postSource = route.source.slice(route.source.indexOf("export async function POST"));
    const authIndex = postSource.indexOf(route.orderedMarkers[0]);

    assert(authIndex >= 0, `${route.name} route should authenticate`);
    for (const marker of route.orderedMarkers.slice(1)) {
      const markerIndex = postSource.indexOf(marker);

      assert(markerIndex >= 0, `${route.name} route should contain ${marker}`);
      assert(authIndex < markerIndex, `${route.name} route should auth before ${marker}`);
    }

    assert(
      authIndex < postSource.indexOf(route.writeMarker),
      `${route.name} route should authenticate before writes`
    );
  }
});

test("simple and decision-based merges require server-verifiable confirmation", () => {
  const mergeRouteSource = fs.readFileSync(
    path.join(process.cwd(), "app", "admin", "duplicates", "merge", "route.ts"),
    "utf8"
  );
  const confirmButtonSource = fs.readFileSync(
    path.join(
      process.cwd(),
      "app",
      "admin",
      "duplicates",
      "merge-preview",
      "MergeConfirmButton.tsx"
    ),
    "utf8"
  );

  assert.match(
    mergeRouteSource,
    /if\s*\(!canMerge\s*\|\|\s*!hasConfirmation\(confirmation,\s*candidateId\)\)/
  );
  assert.match(confirmButtonSource, /name="confirmation"/);
  assert.match(confirmButtonSource, /confirmationInputRef\.current\.value = confirmed/);
});

test("existing bigint ID handling remains string-safe", () => {
  const hugeA = "90071992547409931234";
  const hugeB = "80000000000000000001";

  assert.deepEqual(getDuplicatePairIds(hugeA, hugeB), [hugeB, hugeA]);
});

test("full-catalog guard catches Animal and Universal Nutrition wording", () => {
  assert(productNameSimilarity(
    "Universal Nutrition Animal Flex Joint Care 44 Packs",
    "Animal Flex 44 packs"
  ) >= 0.64);
  const match = findPotentialDuplicate(
    "Universal Nutrition Animal Flex Joint Care 44 Packs",
    [{ id: "956", name: "Animal Flex 44 packs" }],
    [{ product_id: "956", external_name: "Animal Flex 44 packs" }]
  );
  assert.equal(match.productId, "956");
});

test("catalog search authenticates before parsing and database queries", () => {
  const source = fs.readFileSync(
    path.join(
      process.cwd(),
      "app",
      "admin",
      "product-matching",
      "catalog-search",
      "route.ts"
    ),
    "utf8"
  );
  const getSource = source.slice(source.indexOf("export async function GET"));
  const auth = getSource.indexOf("requireAdminRoute(request)");
  assert(auth >= 0);
  assert(auth < getSource.indexOf("new URL(request.url)"));
  assert(auth < getSource.indexOf("supabaseAdmin"));
});

test("new-product decisions require full-catalog confirmation and manual search is validated", () => {
  const source = fs.readFileSync(
    path.join(
      process.cwd(),
      "app",
      "admin",
      "product-matching",
      "decision",
      "route.ts"
    ),
    "utf8"
  );
  assert.match(source, /confirmNewProduct !== "yes"/);
  assert.match(source, /loadPotentialDuplicate\(reviewItem\.product_title\)/);
  assert.match(source, /APPROVE_EXISTING_VARIANT_MANUAL/);
  assert.match(source, /APPROVE_NEW_VARIANT_SEED_EXISTING_MANUAL/);
  assert.match(source, /variant\.product_id\) !== selectedProductId/);
});

test("automation review queue is admin-only, paginated and exposes bounded evidence without catalogue writes", () => {
  const page = fs.readFileSync(path.join(process.cwd(), "app", "admin", "automation-review", "page.tsx"), "utf8");
  const components = fs.readFileSync(path.join(process.cwd(), "app", "admin", "automation-review", "components.tsx"), "utf8");
  const data = fs.readFileSync(path.join(process.cwd(), "app", "admin", "lib", "automationReviewQueueData.ts"), "utf8");
  assert.match(page, /await requireAdminPage\(\)/);
  assert.match(page, /loadReviewQueuePage\(filters, requestedPage\)/);
  assert.match(data, /rpc\("read_automation_review_queue_page_v1"/);
  assert.match(data, /AUTOMATION_REVIEW_CAPABILITY_MATRIX/);
  assert.match(data, /data\.rows\.length > pageSize/);
  assert.match(data, /revision_changed/);
  assert.match(data, /new Set\(data\.rows\.map/);
  assert.match(data, /incomplete or invalid page/);
  assert.doesNotMatch(page, /loadCompleteReviewQueue|loadCompleteReviewExecutions|filterAndPaginateReviewRows/);
  assert.match(page, /row\.execution_request/);
  assert.match(page, /PENDING.*APPROVED.*REJECTED.*IGNORED.*EXPIRED.*EXECUTING.*EXECUTED.*FAILED/s);
  assert.match(page, /Freshness-only.*Stock and price.*Identity.*Source problems/s);
  assert.match(page, /AUTONOMOUS.*REVIEW_EXECUTABLE.*REVIEW_ONLY.*UNSUPPORTED/s);
  assert.match(page, /Każdy poziom pewności/);
  assert.match(page, /capabilityForReview/);
  assert.match(page, /decisionGroupForReview/);
  assert.match(page, /confidenceForReview/);
  assert.match(page, /before_state.*proposed_state.*impact_summary.*source_evidence/);
  assert.match(page, /Zaznaczone oferty/);
  assert.doesNotMatch(page, /value="approve_execute"/);
  assert.match(page, /value="approve"/);
  assert.match(page, /reviewQueuePageHref/);
  assert.match(page, /Wykonaj zatwierdzoną decyzję/);
  assert.match(page, /Approval alone has not changed the catalogue/);
  assert.match(page, /existing protected importer approval and executor RPCs/);
  assert.match(page, /Execution adapter/);
  assert.match(page, /Recommended decision/);
  assert.match(page, /Capability note/);
  assert.match(page, /Disabled reason/);
  assert.match(page, /confirmExecution/);
  assert.match(page, /disabled=\{!adapterReady\}/);
  assert.match(page, /Historia wykonania/);
  assert.match(data, /idempotency_result/);
  assert.match(page, /Oferty wymagające decyzji/);
  assert.match(page, /Jak z tego korzystać\?/);
  assert.match(page, /Co wykryto\?/);
  assert.match(page, /Co masz zrobić\?/);
  assert.match(page, /Na razie nic nie klikaj/);
  assert.match(page, /Zostaw do analizy technicznej/);
  assert.match(page, /Szczegóły techniczne — dla osoby przygotowującej zmianę/);
  assert.match(page, /rowCapability\.capability === "REVIEW_EXECUTABLE"/);
  assert.match(page, /rowCapability\.capability !== "REVIEW_EXECUTABLE"/);
  assert.match(components, /Stan pracy/);
  assert.match(components, /Do Twojej decyzji/);
  assert.match(components, /Zatwierdzone do wykonania/);
  assert.match(components, /Zostaw technikowi/);
  assert.match(components, /Szukaj w bieżącej kolejce/);
  assert.match(components, /Pokaż również starsze, zastąpione wersje z historii/);
  assert.match(page, /ReviewQueueViewSwitch/);
  assert.match(page, /summary\.ownerRemaining/);
  const readProjection = fs.readFileSync(path.join(process.cwd(), "supabase/migrations/20261119150000_read_automation_review_queue_page.sql"), "utf8");
  assert.match(readProjection, /q\.source_price,q\.source_url,\s*q\.current_product_id,q\.current_variant_id/);
  assert.match(page, /from\("products"\)\.select\("id,name,slug"\)/);
  assert.match(page, /from\("product_variants"\)\.select\("id,display_name"\)/);
  assert.match(page, /Porównaj te dwie strony przed decyzją/);
  assert.match(page, /Otwórz ofertę \{row\.retailer\}/);
  assert.match(page, /Otwórz produkt SupplementScout/);
  assert.match(page, /Cena wykryta/);
  assert.match(page, /Zapisana cena/);
  assert.match(page, /safeUrl\(row\.source_url\)/);
  assert.doesNotMatch(page, /from\("(?:products|product_variants|retailer_products|offers|price_history)"\)\.update/);
  assert.doesNotMatch(components, /\.update\(|\.insert\(|\.delete\(/);
  assert.match(page, /import Image from "next\/image"/);
  assert.equal((page.match(/\/mascots\/supplement-scout-raccoon\.webp/g) || []).length, 1);
  assert.equal((page.match(/\/mascots\/supplement-scout-human-scout\.png/g) || []).length, 1);
  assert.equal(fs.existsSync(path.join(process.cwd(), "public", "mascots", "supplement-scout-raccoon.webp")), true);
  assert.equal(fs.existsSync(path.join(process.cwd(), "public", "mascots", "supplement-scout-human-scout.png")), true);
});

test("Review Queue filters the complete bounded result before pagination", () => {
  const {
    filterAndPaginateReviewRows,
    normalizeReviewQueueScope,
    reviewQueuePageHref,
  } = loadTsModule("app/admin/lib/automationReviewQueue.ts");
  const rows = Array.from({ length: 75 }, (_, index) => ({
    id: String(index + 1),
    retailer: index === 64 ? "eBay UK" : "Fit House",
    retailer_id: index === 64 ? "12" : "9",
    offer_id: String(700 + index),
    product_title: index === 64 ? "Needle Match Product" : `Ordinary Product ${index}`,
    variant_title: null,
    review_kind: "COMMERCIAL_CHANGE",
    operation_type: "UPDATE_STOCK",
    reason_codes: "STOCK_CHANGE",
    source_evidence: { confidence: "HIGH" },
    impact_summary: {},
  }));
  const filters = {
    status: "PENDING",
    retailer: "",
    kind: "",
    group: "",
    confidence: "",
    capability: "",
    query: "needle match",
    scope: normalizeReviewQueueScope(""),
  };
  const result = filterAndPaginateReviewRows(rows, filters, 1, 50);
  assert.equal(result.total, 1);
  assert.equal(result.rows[0].id, "65");
  assert.equal(result.page, 1);
  assert.equal(result.totalPages, 1);
  assert.deepEqual(result.retailers, ["eBay UK", "Fit House"]);
  assert.equal(reviewQueuePageHref({ ...filters, query: "", retailer: "eBay UK" }, 2), "?retailer=eBay+UK&page=2");
});

test("Review Queue work dashboard separates owner work, technical rows and completed progress", () => {
  const {
    currentReviewRows,
    filterAndPaginateReviewRows,
    reviewQueueWorkBucket,
    summarizeReviewQueue,
  } = loadTsModule("app/admin/lib/automationReviewQueue.ts");
  const now = Date.parse("2026-10-07T12:00:00.000Z");
  const base = {
    retailer: "eBay UK", retailer_id: "12", product_title: "Product", variant_title: "Vanilla",
    review_kind: "COMMERCIAL_CHANGE", operation_type: "UPDATE_STOCK", reason_codes: "STOCK_CHANGE",
    source_evidence: {}, impact_summary: {}, expires_at: "2026-10-08T12:00:00.000Z", superseded_by_review_id: null,
  };
  const rows = [
    { ...base, id: "1", offer_id: "100", review_status: "PENDING", plan_fingerprint: "a".repeat(64), updated_at: "2026-10-07T08:00:00.000Z" },
    { ...base, id: "2", offer_id: "101", review_status: "APPROVED", plan_fingerprint: "b".repeat(64), updated_at: "2026-10-07T08:00:00.000Z" },
    { ...base, id: "3", offer_id: "102", review_status: "EXECUTING", plan_fingerprint: "c".repeat(64), updated_at: "2026-10-07T08:00:00.000Z" },
    { ...base, id: "4", offer_id: "103", review_status: "EXECUTED", plan_fingerprint: "d".repeat(64), updated_at: "2026-10-07T08:00:00.000Z" },
    { ...base, id: "5", retailer: "10 Reps", retailer_id: "14", offer_id: "104", review_status: "PENDING", review_kind: "SOURCE_FAILURE", operation_type: "SOURCE_MISSING", reason_codes: "SOURCE_VARIANT_MISSING", plan_fingerprint: null, updated_at: "2026-10-07T08:00:00.000Z" },
    { ...base, id: "6", offer_id: "105", review_status: "PENDING", plan_fingerprint: "f".repeat(64), superseded_by_review_id: "9", updated_at: "2026-10-07T08:00:00.000Z" },
  ];
  assert.equal(reviewQueueWorkBucket(rows[0], now), "DECIDE");
  assert.equal(reviewQueueWorkBucket(rows[1], now), "EXECUTE");
  assert.equal(reviewQueueWorkBucket(rows[4], now), "TECHNICAL");
  const summary = summarizeReviewQueue(rows, now);
  assert.deepEqual({ decide: summary.decide, execute: summary.execute, processing: summary.processing, technical: summary.technical, completed: summary.completed, ownerRemaining: summary.ownerRemaining, completedToday: summary.completedToday, total: summary.total }, { decide: 1, execute: 1, processing: 1, technical: 1, completed: 1, ownerRemaining: 2, completedToday: 1, total: 5 });
  const searchFilters = { status: "ALL", retailer: "", kind: "", group: "", confidence: "", capability: "", query: "104", scope: "DECISIONS", bucket: "ALL", display: "LIST" };
  const globalSearch = filterAndPaginateReviewRows(rows, searchFilters, 1, 50);
  assert.equal(globalSearch.total, 1);
  assert.equal(globalSearch.rows[0].id, "5");
  const repeatedOffer = [
    { ...rows[3], id: "1014", offer_id: "2703", review_status: "EXPIRED", updated_at: "2026-10-05T05:15:55.000Z" },
    { ...rows[3], id: "1159", offer_id: "2703", review_status: "EXPIRED", updated_at: "2026-10-07T11:56:22.000Z" },
  ];
  assert.deepEqual(currentReviewRows(repeatedOffer).map((row) => row.id), ["1159"]);
  assert.deepEqual(currentReviewRows([{ ...repeatedOffer[1], superseded_by_review_id: "1200" }, repeatedOffer[0]]).map((row) => row.id), ["1014"]);
  assert.equal(filterAndPaginateReviewRows(currentReviewRows(repeatedOffer), { ...searchFilters, query: "2703" }, 1, 50).total, 1);
  assert.equal(filterAndPaginateReviewRows(repeatedOffer, { ...searchFilters, query: "2703", history: true }, 1, 50).total, 2);
});

test("Review Queue return path preserves safe filters, resets pagination and blocks external redirects", () => {
  const { safeAutomationReviewReturnPath, withAutomationReviewExecutionDelivery } = loadTsModule("app/admin/lib/automationReviewReturnPath.ts");
  assert.equal(safeAutomationReviewReturnPath("/admin/automation-review?retailer=Fit+House&queue=DECIDE&page=4&saved=old", "decision"), "/admin/automation-review?retailer=Fit+House&queue=DECIDE&saved=decision");
  assert.equal(safeAutomationReviewReturnPath("https://www.supplementscout.co.uk/admin/automation-review?q=1982", "execution", "https://www.supplementscout.co.uk"), "/admin/automation-review?q=1982&saved=execution");
  assert.equal(safeAutomationReviewReturnPath("https://example.com/admin/automation-review", "decision", "https://www.supplementscout.co.uk"), "/admin/automation-review?saved=decision");
  assert.equal(safeAutomationReviewReturnPath("?queue=EXECUTE&page=9", "execution"), "/admin/automation-review?queue=EXECUTE&saved=execution");
  assert.equal(safeAutomationReviewReturnPath("?q=2703&history=1", "decision"), "/admin/automation-review?q=2703&history=1&saved=decision");
  assert.equal(withAutomationReviewExecutionDelivery("/admin/automation-review?q=2703&saved=execution", "scheduled"), "/admin/automation-review?q=2703&saved=execution&delivery=scheduled");
});

test("Queued execution leaves owner work immediately and next remaining offer opens on page one", () => {
  const { attachReviewExecutionState, filterAndPaginateReviewRows, summarizeReviewQueue, reviewQueueWorkBucket, REVIEW_QUEUE_WORK_PAGE_SIZE } = loadTsModule("app/admin/lib/automationReviewQueue.ts");
  const now = Date.parse("2026-10-07T12:00:00Z");
  const rows = Array.from({ length: 9 }, (_, index) => ({ id: String(index + 1), retailer: "eBay UK", retailer_id: "12", offer_id: String(100 + index), product_title: "Product", variant_title: "Vanilla", review_kind: "COMMERCIAL_CHANGE", operation_type: "UPDATE_STOCK", reason_codes: "STOCK_CHANGE", source_evidence: {}, impact_summary: {}, review_status: "APPROVED", source_row_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64), updated_at: "2026-10-07T08:00:00Z" }));
  const requests = rows.slice(0, 6).map((row, index) => ({ review_id: row.id, review_fingerprint: row.source_row_fingerprint, plan_fingerprint: row.plan_fingerprint, status: ["QUEUED", "DISPATCHED", "EXECUTING"][index % 3], requested_at: "2026-10-07T11:00:00Z" }));
  const enriched = attachReviewExecutionState(rows, requests);
  const filters = { status: "ALL", retailer: "", kind: "", group: "", confidence: "", capability: "", query: "", scope: "DECISIONS", bucket: "EXECUTE", display: "WORK" };
  const remaining = filterAndPaginateReviewRows(enriched, filters, 1, 1);
  assert.equal(remaining.total, 3);
  assert.equal(remaining.rows[0].id, "7");
  const summary = summarizeReviewQueue(enriched, now);
  assert.equal(summary.processing, 6);
  assert.equal(summary.execute, 3);
  assert.equal(summary.submittedToday, 6);
  assert.equal(summary.completedToday, 0);
  const mismatch = attachReviewExecutionState(rows, [{ ...requests[0], review_fingerprint: "c".repeat(64) }]);
  assert.equal(reviewQueueWorkBucket(mismatch[0], now), "TECHNICAL");
  assert.equal(summarizeReviewQueue([{ ...rows[0], review_status: "EXPIRED" }], now).completedToday, 0);
  const latestFailed = attachReviewExecutionState(rows, [{ ...requests[0], status: "FAILED", requested_at: "2026-10-07T11:30:00Z" }, requests[0]]);
  assert.equal(reviewQueueWorkBucket(latestFailed[0], now), "TECHNICAL");
  assert.equal(REVIEW_QUEUE_WORK_PAGE_SIZE, 10);
  const scrollableRows = Array.from({ length: 12 }, (_, index) => ({ ...rows[6], id: String(100 + index), offer_id: String(200 + index) }));
  const firstWorkingSet = filterAndPaginateReviewRows(scrollableRows, filters, 1, REVIEW_QUEUE_WORK_PAGE_SIZE);
  const secondWorkingSet = filterAndPaginateReviewRows(scrollableRows, filters, 2, REVIEW_QUEUE_WORK_PAGE_SIZE);
  assert.equal(firstWorkingSet.rows.length, 10);
  assert.equal(secondWorkingSet.rows.length, 2);
});

test("Paged execution projection refuses truncation, revision drift and duplicate rows", async () => {
  const fakeFile = require.resolve("../app/lib/supabaseAdmin.ts"), previous = require.cache[fakeFile];
  let response;
  require.cache[fakeFile] = { id: fakeFile, filename: fakeFile, loaded: true, exports: { supabaseAdmin: { rpc: async () => ({data:response,error:null}) } } };
  try {
    const { loadReviewQueuePage } = loadTsModule("app/admin/lib/automationReviewQueueData.ts");
    const filters={display:"WORK"};
    response={schema_version:1,revision:"a".repeat(32),revision_changed:false,page:1,page_size:10,total:2,total_pages:1,rows:[{id:"one"}],retailers:[],summary:{}};
    assert.ok((await loadReviewQueuePage(filters,1)).error);
    response.rows=[{id:"one"},{id:"two"}];response.revision_changed=true;
    assert.ok((await loadReviewQueuePage(filters,1)).error);
    response.revision_changed=false;response.rows=[{id:"one"},{id:"one"}];
    assert.ok((await loadReviewQueuePage(filters,1)).error);
    response.rows=[{id:"one"},{id:"two"}];
    const complete=await loadReviewQueuePage(filters,1);assert.equal(complete.error,null);assert.equal(complete.data.rows.length,2);
  } finally { if(previous)require.cache[fakeFile]=previous;else delete require.cache[fakeFile]; }
});

test("automation review capability matrix exposes only registered execution paths", () => {
  const matrixSource = fs.readFileSync(path.join(process.cwd(), "app", "lib", "automationReviewCapabilityMatrix.ts"), "utf8");
  const adapterSource = fs.readFileSync(path.join(process.cwd(), "app", "lib", "automationReviewAdapters.ts"), "utf8");
  const registry = require("../config/automation-review-execution-adapters.json");
  for (const retailer of ["Whey Okay", "Discount Supplements", "Dolphin Fitness", "GYM HIGH", "Simply Supplements", "6 Pack Supplements", "KIOR Health", "Fit House", "10 Reps", "Gladiator Nutrition", "Jon's Supplements", "eBay UK"]) assert.match(matrixSource, new RegExp(retailer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  for (const operation of ["VERIFY_NO_CHANGE", "UPDATE_PRICE", "UPDATE_STOCK", "UPDATE_PRICE_AND_STOCK", "IDENTITY_PROMOTION", "REBIND_EXISTING_VARIANT", "SOURCE_MISSING", "UNAVAILABLE_DECISION"]) assert.match(matrixSource, new RegExp(operation));
  for (const capability of ["AUTONOMOUS", "REVIEW_EXECUTABLE", "REVIEW_ONLY", "UNSUPPORTED"]) assert.match(matrixSource, new RegExp(capability));
  assert.match(matrixSource, /capabilityForReview/);
  assert.match(matrixSource, /decisionGroupForReview/);
  assert.match(matrixSource, /Whey Okay workflow supports approved exact-identity freshness through its ordinary guarded schedule/);
  assert.doesNotMatch(matrixSource, /current dry-run is blocked by an active\/conflicting session/);
  assert.match(matrixSource, /confidenceForReview/);
  assert.match(matrixSource, /registeredExecution/);
  assert.match(adapterSource, /automation-review-execution-adapters\.json/);
  assert.deepEqual(registry.adapters.map((adapter) => adapter.retailer_slug), ["ebay-uk", "fit-house", "10-reps", "whey-okay", "gladiator-nutrition", "holland-barrett"]);
  assert.equal(registry.adapters.filter((adapter) => adapter.enabled !== false && adapter.operations.includes("UPDATE_STOCK")).length, 6);
  assert.equal(registry.adapters.find((adapter) => adapter.retailer_id === "16").enabled, true);
  assert.equal(registry.adapters.some((adapter) => adapter.operations.some((operation) => /REBIN|MARK_OOS/.test(operation))), false);
  const { capabilityForReview } = loadTsModule("app/lib/automationReviewCapabilityMatrix.ts");
  assert.equal(capabilityForReview("14", "UPDATE_STOCK", "COMMERCIAL_CHANGE").capability, "REVIEW_EXECUTABLE");
  assert.equal(capabilityForReview("14", "MANUAL_REVIEW_IDENTITY", "IDENTITY_CONFLICT").capability, "REVIEW_ONLY");
  assert.equal(capabilityForReview("3", "UPDATE_STOCK", "COMMERCIAL_CHANGE").capability, "REVIEW_EXECUTABLE");
  assert.equal(capabilityForReview("3", "UPDATE_PRICE", "COMMERCIAL_CHANGE").capability, "REVIEW_ONLY");
  assert.equal(capabilityForReview("15", "UPDATE_STOCK", "COMMERCIAL_CHANGE").capability, "REVIEW_EXECUTABLE");
  assert.equal(capabilityForReview("15", "UPDATE_PRICE", "COMMERCIAL_CHANGE").capability, "REVIEW_ONLY");
});

test("automation review decisions fail closed on auth, fingerprint, expiry and bulk incompatibility", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "app", "admin", "automation-review", "decision", "route.ts"), "utf8");
  const handler = source.slice(source.indexOf("export async function POST"));
  assert(handler.indexOf("requireAdminRoute(request)") < handler.indexOf("request.formData()"));
  assert.match(source, /selections\.length > 100/);
  assert.match(source, /source_row_fingerprint/);
  assert.match(source, /new Date\(row\.expires_at\)\.getTime\(\) <= now/);
  assert.match(source, /compatible\.size !== 1/);
  assert.match(source, /\.eq\("review_status", "PENDING"\)/);
  assert.match(source, /confirmed_unavailable !== true/);
  assert.match(source, /confirmImpact/);
  assert.doesNotMatch(source, /approve_execute/);
  assert.doesNotMatch(source, /queue_automation_review_execution/);
  assert.doesNotMatch(source, /resolveReviewAdapter/);
  assert.match(source, /decision_actor/);
  assert.match(source, /variant\.product_id/);
  assert.doesNotMatch(source, /\.from\("(?:products|product_variants|retailer_products|offers|price_history)"\)\.update/);
});

test("automation review execute action authenticates and queues work for the protected scheduled adapter", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "app", "admin", "automation-review", "execute", "route.ts"), "utf8");
  const handler = source.slice(source.indexOf("export async function POST"));
  assert(handler.indexOf("requireAdminRoute(request)") < handler.indexOf("request.formData()"));
  assert.match(source, /\["APPROVED", "FAILED"\]\.includes\(data\.review_status\)/);
  assert.match(source, /Date\.parse\(data\.expires_at\) <= Date\.now\(\)/);
  assert.match(source, /resolveReviewAdapter/);
  assert.match(source, /reviewQueueConfigured/);
  assert.match(source, /reviewWorkflowDispatchConfigured/);
  assert.match(source, /queue_automation_review_execution/);
  assert.match(source, /idempotencyKey/);
  assert.match(source, /previous\.database_writes/);
  assert.match(source, /review_status: "APPROVED"/);
  assert.match(source, /execution_mode: "review-queue"/);
  assert.match(source, /queuedStatus !== "QUEUED"/);
  assert.match(source, /dispatchReviewExecution/);
  assert.match(source, /if \(!reviewWorkflowDispatchConfigured\(\)\)/);
  assert.match(source, /withAutomationReviewExecutionDelivery\(returnPath, "scheduled"\)/);
  assert.match(source, /withAutomationReviewExecutionDelivery\(returnPath, "fallback"\)/);
  assert.match(source, /AUTOMATION_REVIEW_WORKFLOW_DISPATCH_DEFERRED/);
  assert.doesNotMatch(source, /Execution request was queued, but GitHub workflow dispatch failed/);
  assert.doesNotMatch(source, /api\.github\.com|await fetch\(/);
  assert.doesNotMatch(source, /approve_product_import_plan|apply_approved_product_import_plan/);
  assert.doesNotMatch(source, /\.from\("(?:products|product_variants|retailer_products|offers|price_history)"\)/);
});

test("automation review workflow dispatch is token-gated and exactly bound to one review request", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "app", "admin", "lib", "automationReviewWorkflowDispatch.ts"), "utf8");
  const adapterSource = fs.readFileSync(path.join(process.cwd(), "app", "lib", "automationReviewAdapters.ts"), "utf8");
  assert.match(source, /AUTOMATION_REVIEW_GITHUB_TOKEN/);
  assert.match(source, /reviewWorkflowDispatchConfigured/);
  assert.match(adapterSource, /reviewQueueConfigured/);
  assert.doesNotMatch(adapterSource, /AUTOMATION_REVIEW_GITHUB_TOKEN/);
  assert.match(source, /actions\/workflows\/.*dispatches/);
  assert.match(source, /encodeURIComponent\(options\.adapter\.workflow\)/);
  assert.match(source, /ref: "main"/);
  assert.match(source, /inputs:[\s\S]*execution_request_id: options\.executionRequestId/);
  assert.doesNotMatch(source, /review_item_id|review_fingerprint|execution_idempotency_key/);
  assert.match(source, /response\.status !== 204/);
  assert.doesNotMatch(source, /supabaseAdmin|queue_automation_review_execution|approve_product_import_plan|apply_approved_product_import_plan/);
  assert.doesNotMatch(source, /\.from\("(?:products|product_variants|retailer_products|offers|price_history)"\)/);
});

test("Review Queue reports immediate and scheduled delivery honestly without promising a fixed delay", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "app", "admin", "automation-review", "page.tsx"), "utf8");
  assert.match(source, /reviewWorkflowDispatchConfigured/);
  assert.match(source, /istniejący harmonogram/);
  assert.match(source, /Nie klikaj ponownie/);
  assert.match(source, /Odśwież status/);
  assert.match(source, /name="returnTo" value=\{currentHref\}/);
  assert.doesNotMatch(source, /w ciągu kilku minut/);
});

test("Automation Review Queue scheduled worker processes the oldest bounded queue batch", async () => {
  const { assertContext, isSafeRevalidation, run, safeErrorCode, selectCompatibleRequests } = require("./automation-review-queue-worker");
  const checkCapacity = async () => ({ status: "PASS" });
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_SERVER_URL: "https://github.com", GITHUB_RUN_ID: "123", GITHUB_SHA: "a".repeat(40), NEXT_PUBLIC_SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "control" };
  assert.doesNotThrow(() => assertContext(env));
  assert.throws(() => assertContext({ ...env, GITHUB_REF: "refs/heads/other" }), /QUEUE_WORKER_REPOSITORY_INVALID/);
  const request = { id: "11111111-1111-4111-8111-111111111111", review_id: 946, retailer_slug: "ebay-uk", workflow_name: "automation-review-queue-worker.yml", review_fingerprint: "b".repeat(64), plan_fingerprint: "c".repeat(64), idempotency_key: "d".repeat(64), status: "QUEUED" };
  const exactEnv = { ...env, GITHUB_EVENT_NAME: "workflow_dispatch", AUTOMATION_REVIEW_EXECUTION_REQUEST_ID: request.id };
  assert.doesNotThrow(() => assertContext(exactEnv));
  assert.throws(() => assertContext({ ...exactEnv, AUTOMATION_REVIEW_EXECUTION_REQUEST_ID: "" }), /QUEUE_WORKER_EXACT_REQUEST_ID_INVALID/);
  assert.throws(() => assertContext({ ...env, AUTOMATION_REVIEW_EXECUTION_REQUEST_ID: request.id }), /QUEUE_WORKER_SCHEDULE_SCOPE_INVALID/);
  const checkpoints = [], calls = [];
  const query = { select: () => query, eq: () => query, order: () => query, limit: async () => ({ data: [request], error: null }) };
  const db = { from: () => query, rpc: async (_name, args) => { checkpoints.push(args); return { data: { status: args.p_new_status }, error: null }; } };
  const reports = [];
  const result = await run({ env, client: db, checkCapacity, persistReport: (report) => reports.push(report), runEbay: async (options) => { calls.push(options); return { result: "PASS", database_writes: 1 }; } });
  assert.equal(result.selection_mode, "scheduled-batch");
  assert.equal(result.processed, 1);
  assert.equal(reports.length, 1);
  assert.deepEqual(reports[0], result);
  assert.equal(checkpoints.length, 0);
  assert.equal(calls[0].reviewItemId, "946");
  assert.equal(calls[0].executionRequestId, request.id);
  const exactFilters = [];
  const exactQuery = { select: () => exactQuery, eq: (field, value) => (exactFilters.push([field, value]), exactQuery), limit: async (value) => (assert.equal(value, 1), { data: [request], error: null }) };
  const exactCalls = [];
  const exactResult = await run({ env: exactEnv, client: { from: () => exactQuery }, checkCapacity, persistReport: () => {}, runEbay: async (options) => { exactCalls.push(options); return { result: "PASS", database_writes: 1 }; } });
  assert.equal(exactResult.selection_mode, "exact-request");
  assert.equal(exactResult.processed, 1);
  assert.deepEqual(exactFilters, [["status", "QUEUED"], ["id", request.id]]);
  assert.equal(exactCalls[0].executionRequestId, request.id);
  const missingQuery = { select: () => missingQuery, eq: () => missingQuery, limit: async () => ({ data: [], error: null }) };
  await assert.rejects(
    () => run({ env: exactEnv, client: { from: () => missingQuery }, persistReport: () => {}, runEbay: async () => ({ result: "PASS", database_writes: 1 }) }),
    /QUEUE_WORKER_EXACT_REQUEST_UNAVAILABLE/,
  );
  await assert.rejects(
    () => run({ env, client: db, checkCapacity, persistReport: (report) => reports.push(report), runEbay: async () => { const error = new Error("unsafe upstream detail"); error.databaseWrites = 20; throw error; } }),
    (error) => error.message === "QUEUE_WORKER_BATCH_FAILED:1" && error.report.failed[0].error_code === "QUEUE_WORKER_REQUEST_FAILED",
  );
  assert.equal(reports.length, 2);
  assert.equal(reports[1].failed[0].retailer_slug, "ebay-uk");
  assert.equal(reports[1].failed[0].review_id, "946");
  assert.equal(reports[1].failed[0].database_writes, 20);
  assert.equal(reports[1].database_writes, 20);
  assert.equal(safeErrorCode({ code: "REVIEW_EVIDENCE_EXPIRED" }), "REVIEW_EVIDENCE_EXPIRED");
  assert.equal(isSafeRevalidation("REVIEW_EVIDENCE_EXPIRED", 0), true);
  assert.equal(isSafeRevalidation("REVIEW_BINDING_DRIFT", 0), true);
  assert.equal(isSafeRevalidation("REVIEW_EVIDENCE_EXPIRED", 1), false);
  assert.equal(isSafeRevalidation("QUEUE_WORKER_REQUEST_FAILED", 0), false);
  const staleRequests = [
    ["fee86103-ff45-4cd1-bd82-7f9d5ceaab5f", 1225, "REVIEW_EVIDENCE_EXPIRED"],
    ["0ec39c5f-a3dd-453c-97d5-2d46e5abf835", 1228, "REVIEW_EVIDENCE_EXPIRED"],
    ["16fdc9a0-0708-4c9a-8083-31c40e6b3170", 1229, "REVIEW_EVIDENCE_EXPIRED"],
    ["83cffea2-4fa9-4c6a-8e74-b863c81b761e", 1230, "REVIEW_EVIDENCE_EXPIRED"],
    ["05ad036f-4a98-4c92-bbaa-ba43f9c0b704", 1231, "REVIEW_BINDING_DRIFT"],
  ].map(([id, reviewId, errorCode]) => ({ ...request, id, review_id: reviewId, errorCode }));
  const staleQuery = { select: () => staleQuery, eq: () => staleQuery, order: () => staleQuery, limit: async () => ({ data: staleRequests, error: null }) };
  const staleReports = [];
  const staleResult = await run({
    env,
    client: { from: () => staleQuery },
    checkCapacity,
    persistReport: (report) => staleReports.push(report),
    readRequestStatus: async () => "EXPIRED",
    runEbay: async (options) => {
      const stale = staleRequests.find((item) => item.id === options.executionRequestId);
      const error = new Error(stale.errorCode);
      error.code = stale.errorCode;
      error.databaseWrites = 0;
      throw error;
    },
  });
  assert.equal(staleResult.result, "PASS_WITH_REVIEW");
  assert.equal(staleResult.processed, 5);
  assert.equal(staleResult.safe_revalidation.length, 5);
  assert.equal(staleResult.failed.length, 0);
  assert.equal(staleResult.database_writes, 0);
  assert.equal(staleReports.length, 1);
  assert.deepEqual(new Set(staleResult.safe_revalidation.map((item) => item.error_code)), new Set(["REVIEW_EVIDENCE_EXPIRED", "REVIEW_BINDING_DRIFT"]));
  const compatibility = selectCompatibleRequests([
    { id: "fit-1", retailer_slug: "fit-house" },
    { id: "ebay-1", retailer_slug: "ebay-uk" },
    { id: "ten-1", retailer_slug: "10-reps" },
    { id: "fit-2", retailer_slug: "fit-house" },
  ]);
  assert.deepEqual(compatibility.selected.map((item) => item.id), ["fit-1", "ebay-1", "fit-2"]);
  assert.deepEqual(compatibility.deferred.map((item) => item.id), ["ten-1"]);
});

test("Automation Review Queue scheduled worker defers approved rows before claiming them if capacity is unavailable", async () => {
  const { run } = require("./automation-review-queue-worker");
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "SupplementScout/supplementscout", NEXT_PUBLIC_SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "control" };
  const request = { id: "11111111-1111-4111-8111-111111111111", retailer_slug: "ebay-uk", workflow_name: "automation-review-queue-worker.yml" };
  const queue = { select: () => queue, eq: () => queue, order: () => queue, limit: async () => ({ data: [request], error: null }) };
  const result = await run({ env, client: { from: () => queue }, persistReport: () => {},
    checkCapacity: async () => ({ status: "DEFER", reason: "RESOURCE_HEADROOM_LOW" }),
    runEbay: async () => assert.fail("worker must leave the request queued") });
  assert.equal(result.processed, 0);
  assert.equal(result.database_writes, 0);
  assert.deepEqual(result.deferred, [request.id]);
});

test("Automation Review Queue scheduled worker accepts a batch only through admitted recovery and revalidates approval", async t => {
  const { run } = require("./automation-review-queue-worker");
  const { loadControlState } = require("./lib/automation-review-worker-control");
  const repository = "SupplementScout/supplementscout";
  const intent = "98568f7a-d668-4002-a4d0-42dfb6b335a9";
  const eventPath = path.join(process.cwd(), "fixture-recovery-event.json");
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main",
    GITHUB_WORKFLOW_REF: `${repository}/.github/workflows/automation-review-queue-worker.yml@refs/heads/main`,
    GITHUB_RUN_ATTEMPT: "1", GITHUB_REPOSITORY: repository, GITHUB_EVENT_PATH: eventPath,
    AUTOMATION_REVIEW_QUEUE_RECOVERY_ADMITTED: "true",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "offline-control" };
  const event = { repository: { full_name: repository }, inputs: { schedule_recovery_intent: intent } };
  const read = fs.readFileSync;
  const mock = t.mock.method(fs, "readFileSync", (file, ...args) => file === eventPath ? JSON.stringify(event) : read(file, ...args));
  try {
    const noAccess = { from() { assert.fail("invalid batch reached the database"); } };
    for (const [overrides, error] of [
      [{ AUTOMATION_REVIEW_QUEUE_RECOVERY_ADMITTED: "" }, /QUEUE_WORKER_EXACT_REQUEST_ID_INVALID/],
      [{ AUTOMATION_REVIEW_EXECUTION_REQUEST_ID: intent }, /QUEUE_WORKER_RECOVERY_SCOPE_INVALID/],
      [{ GITHUB_RUN_ATTEMPT: "2" }, /QUEUE_WORKER_RECOVERY_SCOPE_INVALID/],
      [{ GITHUB_WORKFLOW_REF: "different-workflow" }, /QUEUE_WORKER_RECOVERY_SCOPE_INVALID/],
      [{ GITHUB_EVENT_NAME: "schedule" }, /QUEUE_WORKER_RECOVERY_SCOPE_INVALID/],
    ]) {
      await assert.rejects(run({ env: { ...env, ...overrides }, client: noAccess }), error);
    }
    event.inputs.zero_business_closeout_execution_request_id = intent;
    await assert.rejects(run({ env, client: noAccess }), /QUEUE_WORKER_RECOVERY_SCOPE_INVALID/);
    delete event.inputs.zero_business_closeout_execution_request_id;

    const request = { id: "11111111-1111-4111-8111-111111111111", review_id: 946, retailer_slug: "ebay-uk",
      retailer_id: 12, workflow_name: "automation-review-queue-worker.yml", environment_name: "production-readonly",
      review_fingerprint: "b".repeat(64), plan_fingerprint: "c".repeat(64), idempotency_key: "d".repeat(64),
      status: "QUEUED", execution_mode: "review-queue" };
    const query = { select: () => query, eq: (key, value) => {
      assert.deepEqual([key, value], ["status", "QUEUED"]); return query;
    }, order: (key, options) => {
      assert.deepEqual([key, options], ["requested_at", { ascending: true }]); return query;
    }, limit: async count => {
      assert.equal(count, 5); return { data: [request], error: null };
    } };
    const client = { from: () => query };
    const options = { env, client, checkCapacity: async () => ({ status: "PASS" }), persistReport() {} };
    const result = await run({ ...options, runEbay: async input => {
      assert.equal(input.executionIdempotencyKey, request.idempotency_key);
      return { result: "PASS", database_writes: 1 };
    } });
    assert.equal(result.selection_mode, "schedule-recovery");
    assert.equal(result.processed, 1);

    const contract = { retailerId: 12, retailerSlug: request.retailer_slug, workflowName: request.workflow_name,
      environment: request.environment_name, operations: new Set(["VERIFY_NO_CHANGE"]) };
    const revalidation = { from(table) {
      if (table === "product_match_review_events") return { select: () => ({
        eq: () => ({ order: async () => ({ data: [], error: null }) }),
      }) };
      return { select: () => ({ eq: () => ({ maybeSingle: async () => ({
        data: table === "automation_review_execution_requests" ? request : { review_status: "PENDING" }, error: null,
      }) }) }) };
    }, rpc() { assert.fail("unapproved item reached a write"); } };
    await assert.rejects(run({ ...options, runEbay: input => loadControlState(revalidation, input, contract, env) }),
      error => error.report.failed[0].error_code === "REVIEW_BINDING_DRIFT" && error.report.database_writes === 0);
  } finally {
    mock.mock.restore();
  }
});

test("Automation Review Queue scheduled worker trusts only a naturally delivered main Watchdog and distinguishes missing from queued delivery", async t => {
  const { isTrustedWatchdogDelivery, watchdogFallbackHold } = require("./lib/automation-review-worker-control");
  const { run: runWorker, watchdogFallbackDue, watchdogExecutionStarted } = require("./automation-review-queue-worker");
  const repository = { full_name: "SupplementScout/supplementscout" };
  const env = { GITHUB_RUN_ATTEMPT: "1", GITHUB_TOKEN: "actions-read",
    GITHUB_WORKFLOW_REF: "SupplementScout/supplementscout/.github/workflows/automation-review-queue-worker.yml@refs/heads/main" };
  const event = { action: "completed", repository, workflow: { path: ".github/workflows/automation-reliability-watchdog.yml" },
    workflow_run: { id: 50229565392, repository, head_repository: repository, head_branch: "main", event: "schedule",
      run_attempt: 1, status: "completed", conclusion: "failure", head_sha: "1".repeat(40) } };
  assert.equal(isTrustedWatchdogDelivery(env, event), true);
  for (const override of [{ event: "workflow_dispatch" }, { run_attempt: 2 }, { head_branch: "pull/1" }, { head_repository: { full_name: "fork/supplementscout" } }]) {
    assert.equal(isTrustedWatchdogDelivery(env, { ...event, workflow_run: { ...event.workflow_run, ...override } }), false);
  }
  assert.equal(isTrustedWatchdogDelivery({ ...env, GITHUB_RUN_ATTEMPT: "2" }, event), false);
  assert.equal(isTrustedWatchdogDelivery(env, { ...event, workflow: { path: ".github/workflows/other.yml" } }), false);
  const now = Date.parse("2026-12-13T13:13:54Z");
  const run = { event: "schedule", head_branch: "main", status: "completed", created_at: "2026-12-13T01:29:50Z" };
  const respond = value => async (url, options) => {
    assert.match(url, /^https:\/\/api\.github\.com\/repos\/SupplementScout\/supplementscout\//);
    assert.equal(options.redirect, "error");
    return { ok: true, json: async () => value };
  };
  const due = latest => watchdogFallbackDue(env, respond({ total_count: 1, workflow_runs: [latest] }), () => now);
  assert.equal(await due(run), true);
  assert.equal(await due({ ...run, status: "queued" }), false);
  assert.equal(await due({ ...run, created_at: "2026-12-13T12:43:54Z" }), false);
  await assert.rejects(() => due({ ...run, event: "workflow_dispatch" }), /QUEUE_WORKER_SCHEDULE_EVIDENCE_INVALID/);

  const job = { name: "watchdog", run_id: event.workflow_run.id, run_attempt: 1, head_sha: event.workflow_run.head_sha,
    status: "completed", conclusion: "failure" };
  const outcomes = jobs => watchdogExecutionStarted(event.workflow_run, env, respond({ total_count: jobs.length, jobs }));
  assert.equal(await outcomes([job]), true);
  assert.equal(await outcomes([{ ...job, conclusion: "success" }]), true);
  assert.equal(await outcomes([{ ...job, conclusion: "skipped" }]), false);
  await assert.rejects(() => outcomes([job, job]), /QUEUE_WORKER_WATCHDOG_JOB_UNBOUND/);
  await assert.rejects(() => outcomes([{ ...job, head_sha: "2".repeat(40) }]), /QUEUE_WORKER_WATCHDOG_JOB_UNBOUND/);
  await assert.rejects(() => outcomes([]), /QUEUE_WORKER_WATCHDOG_JOBS_INCOMPLETE/);

  const { createTestArtifactDirectory } = require("./test-helpers/test-artifact-directory");
  const eventPath = path.join(createTestArtifactDirectory(t), "watchdog-event.json");
  fs.writeFileSync(eventPath, JSON.stringify(event));
  const requestId = "fc705838-7090-4fdc-be1a-bfb3391fda64";
  const query = { select: () => query, eq: () => query, order: () => query,
    limit: async () => ({ data: [{ id: requestId }], error: null }) };
  const workerEnv = { ...env, GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_run", GITHUB_EVENT_PATH: eventPath,
    GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: repository.full_name,
    NEXT_PUBLIC_SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "offline-fixture" };
  const preflightEnv = { ...env, GITHUB_EVENT_NAME: "workflow_run", GITHUB_EVENT_PATH: eventPath };
  const queueEvidence = respond({ total_count: 1, workflow_runs: [{ ...run, status: "queued" }] });
  assert.equal(await watchdogFallbackHold(preflightEnv, queueEvidence, () => now), "ROUTINE_SCHEDULE_PRESENT");
  const githubEvidence = conclusion => async (url, options) => {
    if (url.includes("/workflows/")) return respond({ total_count: 1, workflow_runs: [run] })(url, options);
    assert.equal(url, `https://api.github.com/repos/SupplementScout/supplementscout/actions/runs/${event.workflow_run.id}/attempts/1/jobs?per_page=100`);
    return respond({ total_count: 1, jobs: [{ ...job, conclusion }] })(url, options);
  };
  assert.equal(await watchdogFallbackHold(preflightEnv, githubEvidence("skipped"), () => now), "WATCHDOG_EXECUTION_SKIPPED");
  assert.equal(await watchdogFallbackHold(preflightEnv, githubEvidence("failure"), () => now), null);
  const report = await runWorker({
    env: workerEnv,
    client: { from: () => query },
    fetchImpl: githubEvidence("skipped"),
    now: () => now, persistReport() {},
    checkCapacity() { assert.fail("A skipped Watchdog may not start queue execution"); },
  });
  assert.equal(report.reason, "WATCHDOG_EXECUTION_SKIPPED");
  assert.deepEqual(report.deferred, [requestId]);
  assert.equal(report.database_writes, 0);
  const admittedEnv = { ...workerEnv, AUTOMATION_REVIEW_WATCHDOG_ADMITTED: "true" };
  const admitted = await runWorker({
    env: admittedEnv, client: { from: () => query }, persistReport() {},
    fetchImpl() { assert.fail("A fallback with a reservation must not check for a later native run"); },
    checkCapacity: async () => ({ status: "DEFER", reason: "RESOURCE_HEADROOM_LOW" }),
    runEbay() { assert.fail("Admission cannot override resource headroom"); },
  });
  assert.equal(admitted.selection_mode, "watchdog-fallback");
  assert.equal(admitted.resource_capacity.reason, "RESOURCE_HEADROOM_LOW");
  assert.equal(admitted.database_writes, 0);
  await assert.rejects(runWorker({ env: { ...admittedEnv, GITHUB_RUN_ATTEMPT: "2" } }), /QUEUE_WORKER_EVENT_INVALID/);
});

test("Automation Review Queue scheduled worker measures resource headroom without accepting stale or broken counters", async () => {
  const { checkRetailerResourceCapacity } = require("./lib/retailer-resource-capacity");
  const env = { NEXT_PUBLIC_SUPABASE_URL: "https://aftboxmrdgyhizicfsfu.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "fixture" };
  const sample = (delta, queued) => [
    `node_disk_reads_completed_total{device="nvme0n1"} ${100 + delta}`,
    'node_disk_writes_completed_total{device="nvme0n1"} 50',
    'node_disk_read_bytes_total{device="nvme0n1"} 500',
    'node_disk_written_bytes_total{device="nvme0n1"} 250',
    `node_disk_io_now{device="nvme0n1"} ${queued}`,
    `node_cpu_seconds_total{cpu="0",mode="idle"} ${1000 + delta}`,
    'node_cpu_seconds_total{cpu="0",mode="iowait"} 5',
    'node_memory_MemTotal_bytes 1000',
    'node_memory_MemAvailable_bytes 500',
  ].join("\n");
  const measure = async (delta, queued = 0) => {
    let elapsed = 0, calls = 0;
    return checkRetailerResourceCapacity(env, {
      now: () => elapsed,
      wait: async ms => { elapsed += ms; },
      fetchImpl: async (url, options) => {
        assert.equal(url, env.NEXT_PUBLIC_SUPABASE_URL + "/customer/v1/privileged/metrics");
        assert.equal(options.redirect, "error");
        return { ok: true, text: async () => calls++ === 0 ? sample(0, 0) : sample(delta, queued) };
      },
    });
  };
  assert.equal((await measure(70)).status, "PASS");
  assert.equal((await measure(70, 1)).reason, "RESOURCE_HEADROOM_LOW");
  assert.equal((await measure(20000)).reason, "RESOURCE_HEADROOM_LOW");
  assert.equal((await measure(0)).reason, "RESOURCE_METRICS_INCOMPLETE");
  assert.equal((await measure(-5)).reason, "RESOURCE_DISK_COUNTER_DISCONTINUITY");
  assert.equal((await checkRetailerResourceCapacity({ ...env, NEXT_PUBLIC_SUPABASE_URL: "https://example.test" },
    { fetchImpl: async () => assert.fail("credentials must stay on the production project") })).reason, "RESOURCE_PROJECT_BINDING_MISMATCH");
});

test("Automation Review Queue refresh publishes only a same-run zero-catalogue-write request", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github", "workflows", "ebay-offer-refresh.yml"), "utf8");
  const source = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-reconciliation-apply.js"), "utf8");
  const binding = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-source-binding.js"), "utf8");
  const migration = fs.readFileSync(path.join(process.cwd(), "supabase", "migrations", "20260910193000_allow_automation_review_retry_revisions.sql"), "utf8");
  assert.match(workflow, /refresh-review-queue:[\s\S]*needs: refresh/);
  assert.match(workflow, /automation-review-source-binding\.js/);
  assert.match(workflow, /automation-review-reconciliation-apply\.js/);
  assert.match(source, /report\.expected\?\.catalogue_writes !== 0/);
  assert.match(source, /report\.source\?\.run_id.*env\.GITHUB_RUN_ID/);
  assert.match(source, /publish_automation_review_queue_changes/);
  assert.doesNotMatch(source, /\.from\("(?:products|product_variants|retailer_products|offers|price_history)"\)/);
  assert.match(binding, /contract\.report_sha256 !== reportSha256/);
  assert.match(migration, /review_status in \('PENDING', 'APPROVED', 'EXECUTING'\)/);
  assert.doesNotMatch(migration, /\b(?:insert into|update|delete from)\s+public\.(?:products|product_variants|retailer_products|offers|price_history)\b/i);
});

test("automation review adapter registry is exact, single-row and default-deny", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "app", "lib", "automationReviewAdapters.ts"), "utf8");
  const raw = require("../config/automation-review-execution-adapters.json");
  const { REVIEW_EXECUTION_ADAPTERS } = require("./lib/automation-review-adapter-registry");
  assert.equal(REVIEW_EXECUTION_ADAPTERS.length, 6);
  assert.deepEqual(REVIEW_EXECUTION_ADAPTERS.map((adapter) => adapter.retailerId), ["12", "9", "14", "3", "15", "16"]);
  assert.deepEqual(REVIEW_EXECUTION_ADAPTERS.find((adapter) => adapter.retailerSlug === "ebay-uk").operations, ["VERIFY_NO_CHANGE", "UPDATE_PRICE", "UPDATE_STOCK", "UPDATE_PRICE_AND_STOCK"]);
  assert.deepEqual(REVIEW_EXECUTION_ADAPTERS.find((adapter) => adapter.retailerSlug === "10-reps").operations, ["UPDATE_STOCK"]);
  assert.deepEqual(REVIEW_EXECUTION_ADAPTERS.find((adapter) => adapter.retailerSlug === "whey-okay").operations, ["UPDATE_STOCK"]);
  const gladiator = REVIEW_EXECUTION_ADAPTERS.find((adapter) => adapter.retailerSlug === "gladiator-nutrition");
  assert.equal(gladiator.retailerId, "15");
  assert.equal(gladiator.workerKind, "shared-retailer");
  assert.deepEqual(gladiator.operations, ["UPDATE_STOCK"]);
  assert.deepEqual(gladiator.reasonCodes, ["STOCK_CHANGE"]);
  assert.equal(gladiator.sharedEngine.profile, "gladiator-nutrition");
  assert.equal(gladiator.sharedEngine.postflightProfile, "gladiator-nutrition");
  assert.equal(gladiator.sharedEngine.rolePrefix, "GLADIATOR_NUTRITION_REFRESH");
  assert.equal(gladiator.sharedEngine.expectedExecutionRows, 20);
  assert.equal(gladiator.sharedEngine.expectedCommercialChanges, 1);
  assert.equal(gladiator.sharedEngine.freshnessConfirmationCount, 19);
  assert.equal(raw.adapters.find((adapter) => adapter.retailer_slug === "10-reps").shared_engine.freshness_confirmation_count, 19);
  for (const adapter of REVIEW_EXECUTION_ADAPTERS.filter((candidate) => candidate.workerKind === "shared-retailer")) {
    assert.match(adapter.sharedEngine.engineModule, /^scripts\/[a-z0-9-]+\.js$/);
  }
  assert.match(source, /automation-review-execution-adapters\.json/);
  assert.match(source, /maximumBatch: 1/);
  assert.match(source, /isolation: "per-row"/);
  assert.match(source, /reviewBinding: "immutable-review-record"/);
  assert.match(source, /kind: "control-plane-request"/);
  for (const input of ["execution_request_id", "review_item_id", "review_fingerprint", "review_plan_fingerprint", "execution_idempotency_key"]) assert.match(source, new RegExp(input));
  assert.match(source, /EXECUTION_UNSUPPORTED/);
  assert.doesNotMatch(source, /REBIN|MARK_OOS/);
  const { resolveReviewAdapter } = loadTsModule("app/lib/automationReviewAdapters.ts");
  assert.equal(resolveReviewAdapter("14", "UPDATE_STOCK", "STOCK_CHANGE").adapter?.retailerSlug, "10-reps");
  assert.equal(resolveReviewAdapter("15", "UPDATE_STOCK", "STOCK_CHANGE").adapter?.retailerSlug, "gladiator-nutrition");
  assert.equal(resolveReviewAdapter("15", "UPDATE_PRICE", "STOCK_CHANGE").adapter, null);
  assert.equal(resolveReviewAdapter("15", "UPDATE_STOCK", "PRICE_CHANGE").adapter, null);
  assert.equal(resolveReviewAdapter("16", "UPDATE_STOCK", "STOCK_CHANGE").adapter?.retailerSlug, "holland-barrett");
  assert.equal(resolveReviewAdapter("16", "UPDATE_PRICE", "PRICE_CHANGE").adapter, null);
  assert.equal(resolveReviewAdapter("16", "UPDATE_STOCK", "PRICE_CHANGE").adapter, null);
  assert.equal(resolveReviewAdapter("17", "UPDATE_STOCK", "STOCK_CHANGE").adapter, null);
  assert.equal(resolveReviewAdapter("14", "MANUAL_REVIEW_IDENTITY", "SOURCE_MISSING").adapter, null);
});

test("H&B approved review capabilities execute stock only and retain source/identity/policy reviews", () => {
  const { capabilityForReview, decisionGroupForReview } = loadTsModule("app/lib/automationReviewCapabilityMatrix.ts");
  assert.equal(capabilityForReview("16", "UPDATE_STOCK", "COMMERCIAL_CHANGE").capability, "REVIEW_EXECUTABLE");
  assert.equal(capabilityForReview("16", "MANUAL_REVIEW_IDENTITY", "IDENTITY_CONFLICT").capability, "REVIEW_ONLY");
  assert.equal(capabilityForReview("16", "MANUAL_REVIEW", "SOURCE_FAILURE").capability, "REVIEW_ONLY");
  assert.equal(capabilityForReview("16", "MANUAL_REVIEW", "POLICY_REVIEW").capability, "REVIEW_ONLY");
  assert.equal(decisionGroupForReview("MANUAL_REVIEW", "SOURCE_FAILURE"), "Source problems");
  assert.equal(decisionGroupForReview("MANUAL_REVIEW", "POLICY_REVIEW"), "Stock and price");
  assert.equal(capabilityForReview("15", "UPDATE_STOCK", "COMMERCIAL_CHANGE").capability, "REVIEW_EXECUTABLE");
});

test("automation review UI exposes executable versus review drift scope", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "app", "admin", "automation-review", "page.tsx"), "utf8");
  const data = fs.readFileSync(path.join(process.cwd(), "app", "admin", "lib", "automationReviewQueueData.ts"), "utf8");
  assert.match(source, /source_evidence\?\.drift_scope/);
  assert.match(source, /Drift scope: \{driftScope\}/);
  assert.match(data, /read_automation_review_queue_page_v1/);
  const reader = fs.readFileSync(path.join(process.cwd(), "supabase/migrations/20261119150000_read_automation_review_queue_page.sql"), "utf8");
  assert.match(reader, /expires_at<=now\(\) and review_status in/);
  assert.match(source, /current === "FAILED".*execution\?\.database_writes/s);
});

test("execution request migration is additive, immutable, role-closed and contains no catalogue DML", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "supabase", "migrations", "20260830173000_create_automation_review_execution_requests.sql"), "utf8");
  assert.match(source, /^begin;/i); assert.match(source, /commit;\s*$/i);
  assert.match(source, /create table public\.automation_review_execution_requests/);
  assert.match(source, /create table public\.automation_review_execution_events/);
  assert.match(source, /where status in \('QUEUED','DISPATCHED','EXECUTING'\)/);
  assert.match(source, /AUTOMATION_EXECUTION_REQUEST_IDENTITY_IMMUTABLE/);
  assert.match(source, /queue_automation_review_execution/);
  assert.match(source, /record_automation_review_execution_checkpoint/);
  assert.match(source, /coalesce\(auth\.role\(\),''\) <> 'service_role'/);
  assert.doesNotMatch(source, /current_user <> 'service_role'/);
  assert.match(source, /grant execute on function public\.queue_automation_review_execution[^;]+ to service_role/s);
  assert.doesNotMatch(source, /\b(drop|truncate)\b/i);
  assert.doesNotMatch(source, /\b(?:insert into|update|delete from)\s+public\.(?:products|product_variants|retailer_products|offers|price_history)\b/i);
});

test("Review Queue eBay worker is workflow-bound, revalidates evidence and forbids replay or offer 2686", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-ebay-worker.js"), "utf8");
  const control = fs.readFileSync(path.join(process.cwd(), "scripts", "lib", "automation-review-worker-control.js"), "utf8");
  const { parseArgs, assertContext } = require("./automation-review-ebay-worker");
  const args = ["--review-item-id=7", "--execution-request-id=11111111-1111-4111-8111-111111111111", "--retailer=ebay-uk", `--review-fingerprint=${"a".repeat(64)}`, `--review-plan-fingerprint=${"b".repeat(64)}`, `--execution-idempotency-key=${"c".repeat(64)}`, "--mode=review-queue"];
  assert.deepEqual(parseArgs(args), { reviewItemId: "7", executionRequestId: "11111111-1111-4111-8111-111111111111", retailer: "ebay-uk", reviewFingerprint: "a".repeat(64), reviewPlanFingerprint: "b".repeat(64), executionIdempotencyKey: "c".repeat(64), mode: "review-queue" });
  assert.throws(() => parseArgs(args.map((value) => value.startsWith("--execution-request-id=") ? "--execution-request-id=bad" : value)), /EXECUTION_REQUEST_ID_INVALID/);
  assert.throws(() => assertContext({}), /WORKER_CONTEXT_INVALID/);
  assert.doesNotThrow(() => assertContext({ GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", SUPABASE_SERVICE_ROLE_KEY: "x", NEXT_PUBLIC_SUPABASE_URL: "https://example.test", EBAY_CANARY_APPROVER_DATABASE_URL: "x", EBAY_CANARY_EXECUTOR_DATABASE_URL: "x", EBAY_REFRESH_VALIDATOR_DATABASE_URL: "x" }));
  assert.match(source, /claimDispatched/);
  assert.match(control, /request\.status === "QUEUED"/);
  assert.match(control, /WORKFLOW_DISPATCH_CLAIMED/);
  assert.match(control, /review\.review_status === "APPROVED"/);
  assert.match(control, /event\.source_row_fingerprint === review\.source_row_fingerprint/);
  assert.match(control, /event\.plan_fingerprint === review\.plan_fingerprint/);
  assert.match(source, /SOURCE_FINGERPRINT_DRIFT/);
  assert.match(source, /APPROVED_PRICE_DRIFT/);
  assert.match(source, /PLAN_FINGERPRINT_DRIFT/);
  assert.match(source, /DATABASE_BEFORE_STATE_DRIFT/);
  assert.match(source, /OFFER_2686_FORBIDDEN/);
  assert.match(source, /APPLY_RESULT_SCOPE_DRIFT/);
  assert.match(source, /actionForPlan\(fresh\.approved\.entry\.resolved_plan\) === "VERIFY_NO_CHANGE"/);
  assert.match(source, /price_history_delta/);
  assert.doesNotMatch(source, /\b(?:insert into|update|delete from)\s+(?:public\.)?(?:products|product_variants|retailer_products|offers|price_history)\b/i);
});

test("Review Queue eBay worker claims a queued direct dispatch only after the workflow starts", async () => {
  const { claimDispatched } = require("./automation-review-ebay-worker");
  const previous = {
    GITHUB_RUN_ID: process.env.GITHUB_RUN_ID,
    GITHUB_SERVER_URL: process.env.GITHUB_SERVER_URL,
    GITHUB_REPOSITORY: process.env.GITHUB_REPOSITORY,
    GITHUB_SHA: process.env.GITHUB_SHA,
    GITHUB_ACTOR: process.env.GITHUB_ACTOR,
  };
  process.env.GITHUB_RUN_ID = "12345";
  process.env.GITHUB_SERVER_URL = "https://github.com";
  process.env.GITHUB_REPOSITORY = "SupplementScout/supplementscout";
  process.env.GITHUB_SHA = "a".repeat(40);
  process.env.GITHUB_ACTOR = "review-worker";
  try {
    const calls = [];
    const db = { rpc: async (name, args) => { calls.push({ name, args }); return { data: { status: args.p_new_status }, error: null }; } };
    const request = { id: "11111111-1111-4111-8111-111111111111", status: "QUEUED" };
    const claimed = await claimDispatched(db, request, { executionRequestId: request.id });
    assert.equal(claimed.status, "DISPATCHED");
    assert.equal(calls[0].name, "record_automation_review_execution_checkpoint");
    assert.equal(calls[0].args.p_new_status, "DISPATCHED");
    assert.equal(calls[0].args.p_checkpoint, "WORKFLOW_DISPATCH_CLAIMED");
    assert.equal(calls[0].args.p_evidence.run_id, "12345");
    assert.equal(calls[0].args.p_evidence.database_writes, 0);
    const alreadyDispatched = await claimDispatched(db, { ...request, status: "DISPATCHED" }, { executionRequestId: request.id });
    assert.equal(alreadyDispatched.status, "DISPATCHED");
    assert.equal(calls.length, 1);
    await assert.rejects(() => claimDispatched(db, { ...request, status: "EXECUTING" }, { executionRequestId: request.id }), /EXECUTION_REQUEST_BINDING_DRIFT/);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("Review Queue worker trusts the immutable admin approval event after publisher metadata drift", async () => {
  const { loadControlState } = require("./lib/automation-review-worker-control");
  const fingerprint = "a".repeat(64), planFingerprint = "b".repeat(64);
  const review = {
    id: "77", retailer_id: "9", review_status: "APPROVED", operation_type: "UPDATE_STOCK",
    source_row_fingerprint: fingerprint, plan_fingerprint: planFingerprint,
    source_captured_at: "2026-10-05T16:00:00.000Z", expires_at: "2099-10-05T16:00:00.000Z",
    decision_actor: "automation-review-publisher", decision_at: "2026-10-05T16:30:00.000Z",
    before_state: { in_stock: false }, proposed_state: { in_stock: true },
  };
  const request = {
    id: "11111111-1111-4111-8111-111111111111", review_id: "77", status: "DISPATCHED",
    retailer_id: "9", retailer_slug: "fit-house", workflow_name: "automation-review-queue-worker.yml",
    environment_name: "production-readonly", execution_mode: "review-queue", operation_type: "UPDATE_STOCK",
    review_fingerprint: fingerprint, plan_fingerprint: planFingerprint, idempotency_key: "c".repeat(64),
  };
  const approval = {
    previous_status: "PENDING", new_status: "APPROVED", actor: "authenticated-admin",
    source_row_fingerprint: fingerprint, plan_fingerprint: planFingerprint,
    created_at: "2026-10-05T16:30:00.000Z",
  };
  const client = (events) => ({
    from(table) {
      const value = table === "product_match_review_queue" ? review : table === "automation_review_execution_requests" ? request : events;
      const query = {
        select: () => query,
        eq: () => query,
        order: async () => ({ data: value, error: null }),
        maybeSingle: async () => ({ data: value, error: null }),
      };
      return query;
    },
  });
  const options = { reviewItemId: "77", executionRequestId: request.id, retailer: "fit-house", reviewFingerprint: fingerprint, reviewPlanFingerprint: planFingerprint, executionIdempotencyKey: request.idempotency_key, mode: "review-queue" };
  const contract = { retailerId: "9", retailerSlug: "fit-house", operations: new Set(["UPDATE_STOCK"]), workflowName: request.workflow_name, environment: request.environment_name };

  const state = await loadControlState(client([approval]), options, contract);
  assert.equal(state.review.id, "77");
  await assert.rejects(() => loadControlState(client([{ ...approval, actor: "automation-review-publisher" }]), options, contract), /APPROVAL_AUDIT_MISSING/);
});

test("Review Queue eBay worker derives exact single-row commercial postflight deltas", () => {
  const { assertDatabaseBeforeState, expectedDeltas } = require("./automation-review-ebay-worker");
  const price = expectedDeltas({ expected_state: { offer: { price: "10.00", shipping_cost: "3.99", total_price: "13.99", in_stock: true, url: "https://example.test" } }, offer: { values: { price: "10.58", shipping_cost: "3.99", total_price: "14.57", in_stock: true, url: "https://example.test" } } });
  assert.deepEqual(price.logical_field_deltas, { offer_price_updates: 1, offer_stock_updates: 0, offer_shipping_updates: 0, offer_total_updates: 1, offer_url_updates: 0, mapping_url_updates: 0, last_checked_at_updates: 1 });
  assert.equal(price.row_count_deltas.price_history, 1);
  const stock = expectedDeltas({ expected_state: { offer: { price: "22.49", shipping_cost: "0", total_price: "22.49", in_stock: false, url: "https://example.test" } }, offer: { values: { price: "22.49", shipping_cost: "0", total_price: "22.49", in_stock: true, url: "https://example.test" } } });
  assert.equal(stock.logical_field_deltas.offer_stock_updates, 1);
  assert.equal(stock.row_count_deltas.price_history, 0);
  assert.doesNotThrow(() => assertDatabaseBeforeState(
    { price: "22.4900", shipping_cost: "0.00", total_price: "22.49", in_stock: false, url: "https://example.test", last_checked_at: "2026-09-10T17:00:00.123000Z" },
    { price: "22.49", shipping_cost: "0", total_price: "22.490", in_stock: false, url: "https://example.test", last_checked_at: "2026-09-10T18:00:00.123+01:00" },
  ));
  assert.throws(() => assertDatabaseBeforeState(
    { price: "22.48", shipping_cost: "0", total_price: "22.48", in_stock: false, url: "https://example.test", last_checked_at: "2026-09-10T17:00:00Z" },
    { price: "22.49", shipping_cost: "0", total_price: "22.49", in_stock: false, url: "https://example.test", last_checked_at: "2026-09-10T17:00:00Z" },
  ), /DATABASE_BEFORE_STATE_DRIFT_PRICE/);
});

test("Review Queue eBay worker removes the control credential only during role-separated apply", async () => {
  const { executeWithSeparatedCredentials } = require("./automation-review-ebay-worker");
  const env = { SUPABASE_SERVICE_ROLE_KEY: "control-secret" };
  const result = await executeWithSeparatedCredentials(async () => {
    assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, undefined);
    return { offer_id: "2639" };
  }, {}, "test", env);
  assert.equal(result.offer_id, "2639");
  assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, "control-secret");
  await assert.rejects(() => executeWithSeparatedCredentials(async () => { throw new Error("apply failed"); }, {}, "test", env), /apply failed/);
  assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, "control-secret");
});

test("owner decision audit is bounded, SELECT-only, and starts from immutable admin events", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-owner-decision-audit.js"), "utf8");
  const { auditData, auditExitCode, monitorStatus, parseArgs } = require("./automation-review-owner-decision-audit");
  assert.throws(() => parseArgs(["--mode=apply"]), /AUDIT_MODE_NOT_ALLOWED/);
  assert.match(source, /actor", OWNER/);
  assert.match(source, /previous_status", "PENDING"/);
  assert.match(source, /PAGE_SIZE = 500/);
  assert.doesNotMatch(source, /\.rpc\(|\.insert\(|\.update\(|\.delete\(/);
  const review = { id: 1, retailer_id: 9, offer_id: 44, operation_type: "UPDATE_STOCK", review_status: "EXECUTED", source_row_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64) };
  const decision = { id: 1, review_id: 1, actor: "authenticated-admin", previous_status: "PENDING", new_status: "APPROVED", source_row_fingerprint: review.source_row_fingerprint, plan_fingerprint: review.plan_fingerprint, created_at: "2026-10-05T10:00:00Z" };
  const request = { id: "11111111-1111-4111-8111-111111111111", review_id: 1, retailer_id: 9, operation_type: "UPDATE_STOCK", review_fingerprint: review.source_row_fingerprint, plan_fingerprint: review.plan_fingerprint, status: "EXECUTED", completed_at: "2026-10-05T10:02:00Z", postflight_hash: "c".repeat(64), idempotency_result: "PASS", failed_offer_ids: [], remaining_offer_ids: [], executed_offer_ids: ["44"], expected_deltas: {}, actual_deltas: {}, database_writes: 20, requested_at: "2026-10-05T10:01:00Z" };
  const executionEvent = { id: 1, execution_request_id: request.id, new_status: "EXECUTED", created_at: "2026-10-05T10:02:00Z" };
  const result = auditData({ decisionEvents: [decision], reviews: [review], requests: [request], executionEvents: [executionEvent] }, new Date("2026-10-05T10:03:00Z"));
  assert.equal(result.anomalies.length, 0);
  assert.equal(result.summaries[0].outcome, "EXECUTED");
  assert.equal(result.summaries[0].github_artifact_verification_required, true);
  const recoveredRequest = { ...request, expected_deltas: null };
  const recoveryEvent = {
    ...executionEvent,
    previous_status: "FAILED",
    checkpoint: "VERIFIED_POSTFLIGHT_RECOVERY",
    evidence: {
      kind: "automation-review-verified-postflight-recovery-v1",
      postflight_hash: request.postflight_hash,
      idempotency_result: "PASS",
      database_writes: 20,
      executed_offer_ids: ["44"],
      actual_deltas: {},
    },
  };
  const recovered = auditData(
    { decisionEvents: [decision], reviews: [review], requests: [recoveredRequest], executionEvents: [recoveryEvent] },
    new Date("2026-10-05T10:03:00Z"),
  );
  assert.equal(recovered.anomalies.length, 0);
  const unsealedRecovery = auditData(
    {
      decisionEvents: [decision],
      reviews: [review],
      requests: [recoveredRequest],
      executionEvents: [{ ...recoveryEvent, evidence: { ...recoveryEvent.evidence, kind: "wrong" } }],
    },
    new Date("2026-10-05T10:03:00Z"),
  );
  assert.deepEqual(unsealedRecovery.anomalies, [
    { code: "EXECUTED_EVIDENCE_INCOMPLETE", review_id: "1", execution_request_id: request.id },
  ]);
  assert.deepEqual(monitorStatus({ reviews: [], requests: [], anomalies: [] }), { monitor_status: "SUCCESS", pending_owner_decision_count: 0, active_execution_count: 0, review_attention_count: 0, system_failure_count: 0 });
  const waiting = monitorStatus({ reviews: [{ review_status: "PENDING" }], requests: [], anomalies: [{ code: "OWNER_DECISION_EVIDENCE_DRIFT" }] });
  assert.equal(waiting.monitor_status, "WAITING_FOR_DECISION");
  assert.equal(waiting.pending_owner_decision_count, 1);
  assert.equal(waiting.review_attention_count, 1);
  assert.equal(auditExitCode(waiting), 0);
  const delayedRequest = { ...request, status: "QUEUED", completed_at: null, requested_at: "2026-10-05T09:40:00Z" };
  const delayed = auditData({ decisionEvents: [decision], reviews: [{ ...review, review_status: "APPROVED" }], requests: [delayedRequest], executionEvents: [] }, new Date("2026-10-05T10:03:00Z"));
  assert.deepEqual(delayed.anomalies.filter((row) => row.execution_request_id === request.id), [{ code: "EXECUTION_QUEUE_DELAYED", review_id: "1", execution_request_id: request.id, status: "QUEUED", threshold_minutes: 10 }]);
  const delayedStatus = monitorStatus({ reviews: [{ review_status: "APPROVED" }], requests: [delayedRequest], anomalies: delayed.anomalies });
  assert.equal(delayedStatus.monitor_status, "WAITING_FOR_DECISION");
  assert.equal(delayedStatus.system_failure_count, 0);
  assert.equal(auditExitCode(delayedStatus), 0);
  const failed = monitorStatus({ reviews: [], requests: [{ status: "EXECUTING" }], anomalies: [{ code: "EXECUTION_STUCK" }] });
  assert.equal(failed.monitor_status, "FAILED_SYSTEM");
  assert.equal(failed.active_execution_count, 1);
  assert.equal(failed.system_failure_count, 1);
  assert.equal(auditExitCode(failed), 1);
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github", "workflows", "automation-review-queue-worker.yml"), "utf8");
  assert.match(workflow, /Remove test-only execution evidence/);
  assert.match(workflow, /automation-review-owner-decision-audit\.js/);
  assert.doesNotMatch(workflow, /continue-on-error: true/);
  assert.match(workflow, /steps\.owner_audit\.outcome == 'success'/);
  assert.match(workflow, /execution_request_id:[\s\S]*required: false[\s\S]*recovery_execution_request_id:[\s\S]*required: false/);
  assert.match(workflow, /execution_request_id != '' && github\.event\.inputs\.recovery_execution_request_id == ''/);
  assert.match(workflow, /AUTOMATION_REVIEW_EXECUTION_REQUEST_ID:.*github\.event\.inputs\.execution_request_id/);
  assert.match(workflow, /Monitor status:/);
});

test("Automation Review Queue zero-business closeout is strictly bound and control-only", async () => {
  const auditModule = require("./automation-review-owner-decision-audit");
  const closeoutModule = require("./automation-review-zero-business-closeout");
  const closeoutSource = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-zero-business-closeout.js"), "utf8");
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github", "workflows", "automation-review-queue-worker.yml"), "utf8");
  const requestId = "11111111-1111-4111-8111-111111111111";
  const parentId = "22222222-2222-4222-8222-222222222222";
  const childId = "33333333-3333-4333-8333-333333333333";
  const request = {
    id: requestId,
    review_id: 77,
    retailer_id: 9,
    retailer_slug: "fit-house",
    operation_type: "UPDATE_STOCK",
    review_fingerprint: "a".repeat(64),
    plan_fingerprint: "b".repeat(64),
    status: "FAILED",
    last_checkpoint: "EXECUTION_FAILED",
    database_writes: 20,
    run_id: "40521391539",
    commit_sha: "c".repeat(40),
    requested_at: "2026-10-27T14:00:00Z",
  };
  const review = {
    id: 77,
    retailer_id: 9,
    offer_id: 900,
    retailer_product_id: 901,
    current_product_id: 902,
    current_variant_id: 903,
    operation_type: "UPDATE_STOCK",
    review_status: "FAILED",
    execution_id: requestId,
    source_row_fingerprint: request.review_fingerprint,
    plan_fingerprint: request.plan_fingerprint,
    before_state: {
      offer_id: "900",
      retailer_product_id: "901",
      product_id: "902",
      product_variant_id: "903",
      external_product_id: "1000",
      external_variant_id: "1001",
      price: "12.50",
      shipping_cost: "3.99",
      total_price: "16.49",
      in_stock: true,
      url: "https://shop.test/product?affiliate=1",
      external_url: "https://shop.test/product",
    },
  };
  const decision = {
    review_id: 77,
    actor: "authenticated-admin",
    previous_status: "PENDING",
    new_status: "APPROVED",
    source_row_fingerprint: request.review_fingerprint,
    plan_fingerprint: request.plan_fingerprint,
    created_at: "2026-10-27T13:59:00Z",
  };
  const evidence = {
    kind: "automation-review-verified-zero-business-write-closeout-v1",
    execution_request_id: requestId,
    review_id: "77",
    retailer_id: "9",
    retailer_slug: "fit-house",
    offer_id: "900",
    original_run_id: request.run_id,
    original_commit_sha: request.commit_sha,
    possible_database_writes: 20,
    business_writes: 0,
    parent_plan_ids: [parentId],
    child_plan_ids: [childId],
    apply_run_count: 0,
    batch_approval_count: 0,
    approved_import_plan_count: 0,
    recovery_execution_count: 0,
    before_state_offer_hash: "d".repeat(64),
    before_state_mapping_hash: "e".repeat(64),
  };
  const event = {
    id: 2,
    execution_request_id: requestId,
    previous_status: "FAILED",
    new_status: "FAILED",
    checkpoint: "VERIFIED_ZERO_BUSINESS_WRITE_CLOSEOUT",
    evidence,
    created_at: "2026-10-27T14:05:00Z",
  };
  const withoutCloseout = auditModule.auditData({ decisionEvents: [decision], reviews: [review], requests: [request], executionEvents: [] });
  assert.deepEqual(withoutCloseout.anomalies, [{ code: "FAILED_AFTER_POSSIBLE_WRITE", review_id: "77", execution_request_id: requestId, database_writes: 20 }]);
  const withCloseout = auditModule.auditData({ decisionEvents: [decision], reviews: [review], requests: [request], executionEvents: [event] });
  assert.equal(withCloseout.anomalies.length, 0);
  assert.equal(withCloseout.verifiedZeroBusinessWriteCloseoutCount, 1);
  assert.equal(withCloseout.summaries[0].outcome, "FAILED_VERIFIED_ZERO_BUSINESS_WRITE");
  assert.equal(request.status, "FAILED");
  assert.equal(review.review_status, "FAILED");
  assert.equal(request.database_writes, 20);

  const rejectedEvidence = [
    { kind: "wrong" },
    { execution_request_id: "44444444-4444-4444-8444-444444444444" },
    { review_id: "78" },
    { original_run_id: "40521391540" },
    { original_commit_sha: "f".repeat(40) },
    { business_writes: 1 },
    { apply_run_count: 1 },
    { batch_approval_count: 1 },
    { parent_plan_ids: [] },
    { child_plan_ids: [] },
    { before_state_offer_hash: "invalid" },
    { before_state_mapping_hash: "invalid" },
  ];
  for (const change of rejectedEvidence) {
    const malformed = { ...event, evidence: { ...evidence, ...change } };
    assert.equal(auditModule.hasVerifiedZeroBusinessWriteCloseoutEvidence(request, review, [malformed]), false);
    const result = auditModule.auditData({ decisionEvents: [decision], reviews: [review], requests: [request], executionEvents: [malformed] });
    assert.ok(result.anomalies.some((row) => row.code === "FAILED_AFTER_POSSIBLE_WRITE"));
  }
  const otherFailure = auditModule.monitorStatus({ reviews: [], requests: [], anomalies: [{ code: "EXECUTION_STUCK" }] });
  assert.equal(otherFailure.monitor_status, "FAILED_SYSTEM");

  const terminalEvent = { event: "FAILED_PLAN_SUPERSEDED", reason: "VERIFIED_TERMINAL_FAILURE", business_writes: 0 };
  const snapshot = {
    identity: { current_user: "postgres", session_user: "postgres", read_only: "on", safe_update: null },
    target: { target_environment: "PRODUCTION", project_ref: "aftboxmrdgyhizicfsfu", database_identity: "supplementscout-production:aftboxmrdgyhizicfsfu" },
    request,
    review,
    existingCloseoutCount: 0,
    parentCandidates: [{ id: parentId, retailer_id: "9", target_environment: "PRODUCTION", status: "SUPERSEDED", created_by: `github:SupplementScout/supplementscout:${request.run_id}:1`, code_commit: request.commit_sha, audit_log: [terminalEvent] }],
    children: [{ id: childId, parent_plan_id: parentId, retailer_id: "9", target_environment: "PRODUCTION", status: "SUPERSEDED", code_commit: request.commit_sha, audit_log: [terminalEvent] }],
    counts: { apply_run_count: 0, batch_approval_count: 0, approved_import_plan_count: 0, recovery_execution_count: 0 },
    offer: { row: { id: 900, retailer_product_id: 901, product_id: 902, product_variant_id: 903, retailer_id: 9, price: "12.5000", shipping_cost: "3.990", total_price: "16.49", in_stock: true, url: review.before_state.url }, row_hash: "d".repeat(64) },
    mapping: { row: { id: 901, retailer_id: 9, product_id: 902, product_variant_id: 903, external_product_id: "1000", external_variant_id: "1001", external_url: review.before_state.external_url }, row_hash: "e".repeat(64) },
  };
  const verified = closeoutModule.verifyOwnerSnapshot(snapshot);
  assert.deepEqual(verified.parentPlanIds, [parentId]);
  assert.deepEqual(verified.childPlanIds, [childId]);
  assert.throws(() => closeoutModule.verifyOwnerSnapshot({ ...snapshot, parentCandidates: [{ ...snapshot.parentCandidates[0], status: "FAILED" }] }), /PARENT_NOT_TERMINAL/);
  assert.throws(() => closeoutModule.verifyOwnerSnapshot({ ...snapshot, counts: { ...snapshot.counts, apply_run_count: 1 } }), /APPLY_RUN_PRESENT/);
  assert.throws(() => closeoutModule.verifyOwnerSnapshot({ ...snapshot, counts: { ...snapshot.counts, batch_approval_count: 1 } }), /BATCH_APPROVAL_PRESENT/);
  assert.throws(() => closeoutModule.verifyOwnerSnapshot({ ...snapshot, offer: { ...snapshot.offer, row: { ...snapshot.offer.row, in_stock: false } } }), /OFFER_COMMERCIAL_DRIFT/);
  assert.match(closeoutSource, /begin read only/);
  assert.match(closeoutSource, /postgresClientConfig/);
  assert.match(closeoutSource, /record_automation_review_execution_checkpoint/);
  assert.doesNotMatch(closeoutSource, /(?:insert into|update|delete from)\s+public\.(?:products|product_variants|retailer_products|offers|price_history)/i);

  const ownerQueries = [];
  const fakeOwner = {
    connect: async () => {},
    query: async (sql) => { ownerQueries.push(sql); return { rows: [] }; },
    end: async () => {},
  };
  const rpcCalls = [];
  const fakeControl = {
    rpc: async (name, args) => {
      rpcCalls.push({ name, args });
      return { data: { status: "FAILED", last_checkpoint: "VERIFIED_ZERO_BUSINESS_WRITE_CLOSEOUT", database_writes: 20 }, error: null };
    },
  };
  const env = {
    GITHUB_ACTIONS: "true",
    GITHUB_EVENT_NAME: "workflow_dispatch",
    GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "SupplementScout/supplementscout",
    GITHUB_RUN_ID: "1",
    GITHUB_SHA: "f".repeat(40),
    AUTOMATION_REVIEW_ZERO_BUSINESS_CLOSEOUT_REQUEST_ID: requestId,
    SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: "postgresql://protected",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.test",
    SUPABASE_SERVICE_ROLE_KEY: "protected",
  };
  const outputDirectory = path.join(process.cwd(), "tmp", "automation-review-execution");
  const outputFile = path.join(outputDirectory, `${requestId}-zero-business-closeout.json`);
  fs.rmSync(outputFile, { force: true });
  const report = await closeoutModule.run(
    { executionRequestId: requestId },
    {
      env,
      ownerClient: fakeOwner,
      controlClient: fakeControl,
      readOwnerSnapshot: async () => snapshot,
      readPostCheckpoint: async () => ({
        request: { ...request, last_checkpoint: "VERIFIED_ZERO_BUSINESS_WRITE_CLOSEOUT" },
        review,
        events: [{ previous_status: "FAILED", new_status: "FAILED", checkpoint: "VERIFIED_ZERO_BUSINESS_WRITE_CLOSEOUT", evidence: closeoutModule.buildEvidence(closeoutModule.verifyOwnerSnapshot(snapshot), env, new Date("2026-10-27T14:05:00Z")) }],
      }),
      now: new Date("2026-10-27T14:05:00Z"),
    },
  );
  assert.equal(report.request_status, "FAILED");
  assert.equal(report.review_status, "FAILED");
  assert.equal(report.database_writes_preserved, 20);
  assert.deepEqual(ownerQueries, ["begin read only", "rollback", "begin read only", "rollback"]);
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].args.p_new_status, "FAILED");
  assert.doesNotMatch(closeoutSource, /\.from\(/);
  fs.rmSync(outputFile, { force: true });

  assert.match(workflow, /zero_business_closeout_execution_request_id:[\s\S]*required: false/);
  assert.match(workflow, /github\.event_name == 'workflow_dispatch' && github\.event\.inputs\.zero_business_closeout_execution_request_id != ''/);
  assert.match(workflow, /Verify and close failed zero-business request/);
  assert.match(workflow, /SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: \$\{\{ secrets\.SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL \}\}/);
  assert.match(workflow, /Execute oldest approved queue request[\s\S]*zero_business_closeout_execution_request_id == ''/);
  assert.doesNotMatch(workflow, /schedule[\s\S]{0,200}zero_business_closeout_execution_request_id != ''/);
  assert.equal((workflow.match(/name: Automation Review Queue Worker/g) || []).length, 1);
  assert.match(workflow, /schedule:\s*\n\s*- cron: "8,38 \* \* \* \*"/);
});

test("Automation Review Queue cancelled dispatch closeout proves cancellation before execution and stays control-only", async () => {
  const closeout = require("./automation-review-cancelled-dispatch-closeout");
  const closeoutSource = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-cancelled-dispatch-closeout.js"), "utf8");
  const workerSource = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-shared-retailer-worker.js"), "utf8");
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github", "workflows", "automation-review-queue-worker.yml"), "utf8");
  const requestId = "11111111-1111-4111-8111-111111111111";
  const request = {
    id: requestId,
    review_id: 77,
    retailer_id: 14,
    retailer_slug: "10-reps",
    operation_type: "UPDATE_STOCK",
    review_fingerprint: "a".repeat(64),
    plan_fingerprint: "b".repeat(64),
    status: "DISPATCHED",
    last_checkpoint: "WORKFLOW_DISPATCH_CLAIMED",
    database_writes: 0,
    run_id: "42230815776",
    commit_sha: "c".repeat(40),
    error_code: null,
    error_message: null,
    completed_at: null,
    before_state_hash: null,
    postflight_hash: null,
    idempotency_result: null,
    executed_offer_ids: null,
    failed_offer_ids: null,
    remaining_offer_ids: null,
    expected_deltas: null,
    actual_deltas: null,
  };
  const review = {
    id: 77,
    retailer_id: 14,
    offer_id: 900,
    retailer_product_id: 901,
    operation_type: "UPDATE_STOCK",
    review_status: "APPROVED",
    execution_id: null,
    execution_started_at: null,
    execution_completed_at: null,
    source_row_fingerprint: request.review_fingerprint,
    plan_fingerprint: request.plan_fingerprint,
    before_state: {
      offer_id: "900",
      retailer_product_id: "901",
      product_id: "902",
      product_variant_id: "903",
      external_product_id: "1000",
      external_variant_id: "1001",
      price: "12.50",
      shipping_cost: "3.99",
      total_price: "16.49",
      in_stock: true,
      url: "https://shop.test/product?affiliate=1",
      external_url: "https://shop.test/product",
    },
  };
  const events = [
    { id: 1, previous_status: null, new_status: "QUEUED", checkpoint: "REQUEST_CREATED", evidence: { idempotency_key: "d".repeat(64) }, created_at: "2026-11-06T14:00:00Z" },
    { id: 2, previous_status: "QUEUED", new_status: "DISPATCHED", checkpoint: "WORKFLOW_DISPATCH_CLAIMED", evidence: { run_id: request.run_id, commit_sha: request.commit_sha, database_writes: 0 }, created_at: "2026-11-06T14:09:18Z" },
  ];
  const snapshot = {
    identity: { current_user: "postgres", session_user: "postgres", read_only: "on", safe_update: null },
    target: { target_environment: "PRODUCTION", project_ref: "aftboxmrdgyhizicfsfu", database_identity: "supplementscout-production:aftboxmrdgyhizicfsfu" },
    request,
    review,
    events,
    existingCloseoutCount: 0,
    counts: { parent_plan_count: 0, child_plan_count: 0, apply_run_count: 0, batch_approval_count: 0, approved_import_plan_count: 0, price_history_after_claim_count: 0 },
    offer: { row: { id: 900, retailer_product_id: 901, product_id: 902, product_variant_id: 903, retailer_id: 14, price: "12.5000", shipping_cost: "3.990", total_price: "16.49", in_stock: true, url: review.before_state.url }, row_hash: "e".repeat(64) },
    mapping: { row: { id: 901, retailer_id: 14, product_id: 902, product_variant_id: 903, external_product_id: "1000", external_variant_id: "1001", external_url: review.before_state.external_url }, row_hash: "f".repeat(64) },
  };
  const verified = closeout.verifyOwnerSnapshot(snapshot);
  assert.equal(verified.request.id, requestId);
  assert.throws(() => closeout.verifyOwnerSnapshot({ ...snapshot, events: [...events, { checkpoint: "REVALIDATION_PASSED" }] }), /EVENT_SCOPE_INVALID/);
  assert.throws(() => closeout.verifyOwnerSnapshot({ ...snapshot, counts: { ...snapshot.counts, parent_plan_count: 1 } }), /PARENT_PLAN_COUNT_PRESENT/);
  assert.throws(() => closeout.verifyOwnerSnapshot({ ...snapshot, request: { ...request, database_writes: 1 } }), /REQUEST_EVIDENCE_INVALID/);
  assert.throws(() => closeout.verifyOwnerSnapshot({ ...snapshot, review: { ...review, review_status: "EXECUTING" } }), /REVIEW_STATE_INVALID/);

  const githubRun = {
    id: Number(request.run_id),
    name: "Automation Review Queue Worker",
    path: ".github/workflows/automation-review-queue-worker.yml",
    event: "workflow_dispatch",
    head_branch: "main",
    head_sha: request.commit_sha,
    status: "completed",
    conclusion: "cancelled",
    html_url: `https://github.com/SupplementScout/supplementscout/actions/runs/${request.run_id}`,
  };
  const githubJobs = { jobs: [{
    id: 123,
    name: "execute-next-approved-review",
    status: "completed",
    conclusion: "cancelled",
    html_url: "https://github.test/job/123",
    steps: [
      { name: "Test queue worker without production credentials", conclusion: "success" },
      { name: "Remove test-only execution evidence", conclusion: "success" },
      { name: "Audit owner decisions read-only", conclusion: "success" },
      { name: "Execute oldest approved queue request", status: "completed", conclusion: "cancelled", started_at: "2026-11-06T14:09:20Z", completed_at: "2026-11-06T14:09:43Z" },
    ],
  }] };
  const cancelledRun = closeout.verifyCancelledRun(githubRun, githubJobs, request);
  assert.equal(cancelledRun.runId, request.run_id);
  assert.throws(() => closeout.verifyCancelledRun({ ...githubRun, conclusion: "success" }, githubJobs, request), /RUN_NOT_CANCELLED/);
  assert.throws(() => closeout.verifyCancelledRun(githubRun, { jobs: [{ ...githubJobs.jobs[0], conclusion: "success" }] }, request), /JOB_NOT_CANCELLED/);

  const env = {
    GITHUB_ACTIONS: "true",
    GITHUB_EVENT_NAME: "workflow_dispatch",
    GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "SupplementScout/supplementscout",
    GITHUB_RUN_ID: "42240000000",
    GITHUB_SHA: "1".repeat(40),
    GITHUB_TOKEN: "protected",
    AUTOMATION_REVIEW_CANCELLED_DISPATCH_CLOSEOUT_REQUEST_ID: requestId,
    SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: "postgresql://protected",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.test",
    SUPABASE_SERVICE_ROLE_KEY: "protected",
  };
  assert.doesNotThrow(() => closeout.assertContext({ executionRequestId: requestId }, env));
  assert.throws(() => closeout.assertContext({ executionRequestId: requestId }, { ...env, AUTOMATION_REVIEW_CANCELLED_DISPATCH_CLOSEOUT_REQUEST_ID: "22222222-2222-4222-8222-222222222222" }), /CONTEXT_REQUEST_DRIFT/);

  const now = new Date("2026-11-06T15:00:00Z");
  const evidence = closeout.buildEvidence(verified, cancelledRun, env, now);
  const ownerQueries = [];
  const fakeOwner = { connect: async () => {}, query: async (sql) => { ownerQueries.push(sql); return { rows: [] }; }, end: async () => {} };
  const rpcCalls = [];
  const fakeControl = { rpc: async (name, args) => {
    rpcCalls.push({ name, args });
    return { data: { status: "FAILED", last_checkpoint: closeout.CLOSEOUT_CHECKPOINT, error_code: closeout.ERROR_CODE, database_writes: 0 }, error: null };
  } };
  const output = path.join(process.cwd(), "tmp", "automation-review-execution", `${requestId}-cancelled-dispatch-closeout.json`);
  fs.rmSync(output, { force: true });
  const report = await closeout.run({ executionRequestId: requestId }, {
    env,
    ownerClient: fakeOwner,
    controlClient: fakeControl,
    readOwnerSnapshot: async () => snapshot,
    readCancelledRun: async () => cancelledRun,
    readPostSnapshot: async () => ({
      request: { ...request, status: "FAILED", last_checkpoint: closeout.CLOSEOUT_CHECKPOINT, error_code: closeout.ERROR_CODE, error_message: closeout.ERROR_MESSAGE, completed_at: "2026-11-06T15:00:01Z" },
      review,
      events: [{ previous_status: "DISPATCHED", new_status: "FAILED", checkpoint: closeout.CLOSEOUT_CHECKPOINT, evidence }],
      offer: { row_hash: snapshot.offer.row_hash },
      mapping: { row_hash: snapshot.mapping.row_hash },
      priceHistoryAfterClaimCount: 0,
    }),
    now,
  });
  assert.equal(report.request_status, "FAILED");
  assert.equal(report.review_status, "APPROVED");
  assert.equal(report.business_writes, 0);
  assert.deepEqual(ownerQueries, ["begin read only", "rollback", "begin read only", "rollback"]);
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, "record_automation_review_execution_checkpoint");
  assert.equal(rpcCalls[0].args.p_new_status, "FAILED");
  fs.rmSync(output, { force: true });

  const executingCheckpoint = workerSource.indexOf('checkpoint(db, options.executionRequestId, "EXECUTING", "REVALIDATION_PASSED"');
  const possibleWriteBoundary = workerSource.indexOf("databaseWrites = rows.length");
  const registerBoundary = workerSource.indexOf("engine.register(runPlan, request)");
  assert.ok(executingCheckpoint > 0 && possibleWriteBoundary > executingCheckpoint && registerBoundary > possibleWriteBoundary);
  assert.match(closeoutSource, /begin read only/);
  assert.match(closeoutSource, /record_automation_review_execution_checkpoint/);
  assert.doesNotMatch(closeoutSource, /(?:insert into|update|delete from)\s+public\.(?:products|product_variants|retailer_products|offers|price_history)/i);
  assert.match(workflow, /cancelled_dispatch_closeout_execution_request_id:[\s\S]*required: false/);
  assert.match(workflow, /Verify and close cancelled pre-execution request/);
  assert.match(workflow, /GITHUB_TOKEN: \$\{\{ github\.token \}\}/);
  assert.match(workflow, /AUTOMATION_REVIEW_CANCELLED_DISPATCH_CLOSEOUT_REQUEST_ID/);
  assert.match(workflow, /Execute oldest approved queue request[\s\S]*cancelled_dispatch_closeout_execution_request_id == ''/);
  assert.equal((workflow.match(/name: Automation Review Queue Worker/g) || []).length, 1);
  assert.match(workflow, /schedule:\s*\n\s*- cron: "8,38 \* \* \* \*"/);
});

test("Review Queue postflight recovery reuses the same workflow and cannot replay catalogue writes", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-postflight-recovery.js"), "utf8");
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github", "workflows", "automation-review-queue-worker.yml"), "utf8");
  const { assertContext, parseArgs, recoveryTransition } = require("./automation-review-postflight-recovery");
  const requestId = "11111111-1111-4111-8111-111111111111";
  const args = parseArgs(["--mode=recover", `--execution-request-id=${requestId}`, "--artifact-directory=tmp/input"]);
  assert.equal(args.executionRequestId, requestId);
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", AUTOMATION_REVIEW_RECOVERY_REQUEST_ID: requestId, NEXT_PUBLIC_SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "control" };
  assert.doesNotThrow(() => assertContext(args, env));
  assert.throws(() => assertContext(args, { ...env, AUTOMATION_REVIEW_RECOVERY_REQUEST_ID: "22222222-2222-4222-8222-222222222222" }), /RECOVERY_CONTEXT_REQUEST_DRIFT/);
  const transition = recoveryTransition(
    { id: "77", offer_id: "900", operation_type: "UPDATE_STOCK", source_row_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64), before_state: { in_stock: true }, proposed_state: { in_stock: false } },
    { id: requestId, retailer_id: "9", retailer_slug: "fit-house", review_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64), idempotency_key: "c".repeat(64) },
  );
  assert.equal(transition.offer_id, "900");
  assert.match(source, /runPostflight/);
  assert.match(source, /engine\.buildIdempotencyRun/);
  assert.match(source, /reconcile_automation_review_verified_postflight/);
  assert.doesNotMatch(source, /\.from\("(?:products|product_variants|retailer_products|offers|price_history)"\)\.(?:insert|update|delete)/);
  assert.match(workflow, /gh run download/);
  assert.equal((workflow.match(/name: Automation Review Queue Worker/g) || []).length, 1);
});

test("shared retailer Review Queue worker uses one registry including approved Holland & Barrett", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-shared-retailer-worker.js"), "utf8");
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github", "workflows", "automation-review-queue-worker.yml"), "utf8");
  const capability = fs.readFileSync(path.join(process.cwd(), "app", "lib", "automationReviewCapabilityMatrix.ts"), "utf8");
  const { ADAPTERS, assertContext, parseArgs } = require("./automation-review-shared-retailer-worker");
  assert.deepEqual(Object.keys(ADAPTERS), ["fit-house", "10-reps", "whey-okay", "gladiator-nutrition", "holland-barrett"]);
  for (const adapter of Object.values(ADAPTERS)) {
    assert.equal(adapter.expectedExecutionRows, 20);
    assert.equal(adapter.expectedCommercialChanges, 1);
    assert.equal(adapter.freshnessConfirmationCount, 19);
    assert.deepEqual([...adapter.operations], ["UPDATE_STOCK"]);
  }
  assert.match(source, /engine\.buildReviewQueueRun/);
  assert.match(source, /engine\.buildIdempotencyRun/);
  assert.match(source, /engine\.validate/);
  assert.match(source, /engine\.registrationRequest/);
  assert.match(source, /engine\.approveAndExecute/);
  assert.match(source, /IDEMPOTENCY_FAILED/);
  assert.doesNotMatch(source, /\b(?:insert into|update|delete from)\s+(?:public\.)?(?:products|product_variants|retailer_products|offers|price_history)\b/i);
  assert.match(workflow, /group: retailer-offer-production-write/);
  for (const prefix of ["FIT_HOUSE_SYNC", "TEN_REPS_REFRESH", "WHEY_OKAY_SYNC", "GLADIATOR_NUTRITION_REFRESH", "HOLLAND_BARRETT_REFRESH"]) for (const role of ["VALIDATOR", "APPROVER", "EXECUTOR"]) assert.match(workflow, new RegExp(`${prefix}_${role}_DATABASE_URL`));
  for (const role of ["VALIDATOR", "APPROVER", "EXECUTOR"]) assert.match(workflow, new RegExp(`GLADIATOR_NUTRITION_REFRESH_${role}_DATABASE_URL: \\$\\{\\{ secrets\\.JONS_SYNC_${role}_DATABASE_URL \\}\\}`));
  assert.match(workflow, /WHEY_OKAY_REFRESH_VALIDATOR_DATABASE_URL/);
  assert.match(workflow, /TEN_REPS_FEED_URL/);
  assert.match(capability, /retailerId: "9"[\s\S]*UPDATE_STOCK: registeredExecution\("9"/);
  assert.match(capability, /retailerId: "14"[\s\S]*UPDATE_STOCK: registeredExecution\("14"/);
  assert.match(capability, /retailerId: "3"[\s\S]*UPDATE_STOCK: registeredExecution\("3"/);
  assert.match(capability, /retailerId: "15"[\s\S]*UPDATE_STOCK: registeredExecution\("15"/);
  assert.doesNotMatch(source, /gladiator/i);
  const args = ["--review-item-id=7", "--execution-request-id=11111111-1111-4111-8111-111111111111", "--retailer=10-reps", `--review-fingerprint=${"a".repeat(64)}`, `--review-plan-fingerprint=${"b".repeat(64)}`, `--execution-idempotency-key=${"c".repeat(64)}`, "--mode=review-queue"];
  assert.equal(parseArgs(args).retailer, "10-reps");
  const context = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", SUPABASE_SERVICE_ROLE_KEY: "control", NEXT_PUBLIC_SUPABASE_URL: "https://example.test", TEN_REPS_REFRESH_VALIDATOR_DATABASE_URL: "validator", TEN_REPS_REFRESH_APPROVER_DATABASE_URL: "approver", TEN_REPS_REFRESH_EXECUTOR_DATABASE_URL: "executor" };
  assert.doesNotThrow(() => assertContext(ADAPTERS["10-reps"], context));
  assert.throws(() => assertContext(ADAPTERS["10-reps"], { ...context, TEN_REPS_REFRESH_EXECUTOR_DATABASE_URL: "" }), /WORKER_ROLE_CREDENTIAL_MISSING/);
});

test("all shared production-write workflows preserve pending runs in one serialized queue", () => {
  const workflowDirectory = path.join(process.cwd(), ".github", "workflows");
  const expectedWorkflows = [
    "automation-review-publication-retry.yml",
    "automation-review-queue-worker.yml",
    "ebay-offer-refresh.yml",
    "fit-house-offer-refresh.yml",
    "jons-offer-refresh.yml",
    "simply-supplements-offer-refresh.yml",
    "whey-okay-offer-refresh.yml",
  ];
  const productionWriteWorkflows = fs
    .readdirSync(workflowDirectory)
    .filter((name) => name.endsWith(".yml"))
    .filter((name) => fs.readFileSync(path.join(workflowDirectory, name), "utf8").includes("group: retailer-offer-production-write"))
    .sort();

  assert.deepEqual(productionWriteWorkflows, expectedWorkflows);
  for (const name of expectedWorkflows) {
    const workflow = fs.readFileSync(path.join(workflowDirectory, name), "utf8");
    assert.match(
      workflow,
      /concurrency:\s*\n\s*group: retailer-offer-production-write\s*\n\s*cancel-in-progress: false\s*\n\s*queue: max/,
      `${name} must preserve pending runs while keeping production writes serialized`,
    );
  }
});

test("shared retailer Review Queue engines expose the common guarded execution contract", () => {
  for (const modulePath of ["./fit-house-offer-refresh", "./whey-okay-offer-refresh"]) {
    const engine = require(modulePath);
    for (const method of ["readState", "buildReviewQueueRun", "buildIdempotencyRun", "validate", "registrationRequest", "register", "approveAndExecute"]) {
      assert.equal(typeof engine[method], "function", `${modulePath} must expose ${method}`);
    }
  }
});

test("shared retailer Review Queue selection isolates one stock decision with exact freshness confirmations", () => {
  const { selectReviewQueueExecutionRows } = require("./lib/automation-review-execution-selection");
  const confirmations = Array.from({ length: 19 }, (_, index) => ({ offer_id: String(index + 1), action: "VERIFY_NO_CHANGE", changed_fields: { stock: false, price: false, url: false, blocked: false }, target: { in_stock: true }, source: { in_stock: true } }));
  const selected = { offer_id: "900", action: "UPDATE_STOCK", changed_fields: { stock: true, price: false, url: false, blocked: false }, target: { in_stock: true }, source: { in_stock: false } };
  const selection = { offerId: "900", operation: "UPDATE_STOCK", maximumCommercialChanges: 1, freshnessConfirmationCount: 19 };
  assert.deepEqual(selectReviewQueueExecutionRows({ rows: [selected, ...confirmations] }, selection).map((row) => row.offer_id), ["900", ...confirmations.map((row) => row.offer_id)]);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: [{ ...selected, action: "UPDATE_PRICE" }, ...confirmations] }, selection), /REVIEW_EXECUTION_SOURCE_OPERATION_DRIFT/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: [selected, ...confirmations.slice(0, 18)] }, selection), /REVIEW_EXECUTION_CONFIRMATION_SCOPE_DRIFT/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: [{ ...selected, changed_fields: { stock: true, price: true, url: false, blocked: false } }, ...confirmations] }, selection), /REVIEW_EXECUTION_NOT_ISOLATED_STOCK_CHANGE/);
});

test("shared retailer Review Queue worker behavior binds and proves Fit House, 10 Reps, Whey Okay and Gladiator stock decisions", async (t) => {
  const { run } = require("./automation-review-shared-retailer-worker");
  const { baselineHash, verifyPostflight } = require("./retailer-offer-refresh-postflight");
  const outDir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "shared-retailer-review-worker-"));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  const retailerIds = { "fit-house": "9", "10-reps": "14", "whey-okay": "3", "gladiator-nutrition": "15" };
  const scenarios = [
    { retailer: "fit-house", url: "https://fithouse.uk/p", rolePrefix: "FIT_HOUSE_SYNC", executionRequestId: "11111111-1111-4111-8111-111111111111" },
    { retailer: "10-reps", url: "https://www.10reps.co.uk/p", rolePrefix: "TEN_REPS_REFRESH", executionRequestId: "22222222-2222-4222-8222-222222222222" },
    { retailer: "whey-okay", url: "https://wheyokay.com/p", rolePrefix: "WHEY_OKAY_SYNC", executionRequestId: "33333333-3333-4333-8333-333333333333" },
    { retailer: "gladiator-nutrition", url: "https://www.gladiatornutrition.co.uk/p", rolePrefix: "GLADIATOR_NUTRITION_REFRESH", executionRequestId: "44444444-4444-4444-8444-444444444444" },
  ];
  for (const scenario of scenarios) {
    const beforeState = { offer_id: "900", retailer_product_id: "800", product_id: "700", product_variant_id: "600", price: "10.00", shipping_cost: "3.99", total_price: "13.99", in_stock: true, url: scenario.url, external_url: scenario.url, external_product_id: "500", external_variant_id: "400" };
    const review = { id: 77, retailer_id: retailerIds[scenario.retailer], review_status: "APPROVED", decision_actor: "authenticated-admin", decision_at: "2030-01-01T00:00:00.000Z", expires_at: "2030-01-01T01:00:00.000Z", offer_id: "900", retailer_product_id: "800", operation_type: "UPDATE_STOCK", before_state: beforeState, proposed_state: { ...beforeState, in_stock: false }, source_row_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64) };
    const record = { product: { id: "700" }, variant: { id: "600" }, mapping: { id: "800", external_product_id: "500", external_variant_id: "400", external_url: scenario.url }, offer: { id: "900", price: "10", shipping_cost: "3.990", total_price: "13.99", in_stock: true, url: scenario.url } };
    const confirmations = Array.from({ length: 19 }, (_, index) => ({ offer_id: String(index + 1), action: "VERIFY_NO_CHANGE", changed_fields: { stock: false, price: false, url: false }, atomic_plan: { expected_state: { offer: { price: "10.00", in_stock: true } }, offer: { action: "verify_no_change", values: { price: "10.00", in_stock: true } } } }));
    const changed = { offer_id: "900", retailer_product_id: "800", external_product_id: "500", external_variant_id: "400", action: "UPDATE_STOCK", changed_fields: { stock: true, price: false, url: false, blocked: false }, atomic_plan: { expected_state: { offer: { price: "10.00", in_stock: true } }, offer: { action: "update", values: { price: "10.00", in_stock: false } } } };
    const deltas = { row_count_deltas: { products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 0 }, logical_field_deltas: { offer_price_updates: 0, offer_shipping_updates: 0, offer_total_updates: 0, offer_stock_updates: 1, offer_url_updates: 0, mapping_url_updates: 0, mapping_updated_at_updates: 0, last_checked_at_updates: 20 } };
    const capturedAt = "2030-01-01T00:02:00.000Z";
    const plannedRows = [changed, ...confirmations];
    for (const row of plannedRows) {
      Object.assign(row.atomic_plan.offer.values, {
        shipping_cost: beforeState.shipping_cost, total_price: beforeState.total_price, url: scenario.url, last_checked_at: capturedAt,
      });
      row.atomic_plan.retailer_product = { values: { external_url: scenario.url } };
    }
    const runPlan = { artifacts: [{ retailer_id: review.retailer_id, rows: plannedRows, expected_deltas: deltas }] };
    const child = { child_plan_id: "00000000-0000-4000-8000-000000000001", artifact: runPlan.artifacts[0] };
    const receipt = { status: "APPLIED", child_plan_id: child.child_plan_id, run_id: "apply-1", recovery_manifest_id: "recovery-1",
      execution_fingerprint: "a".repeat(64), actual_migration_fingerprint: "b".repeat(64), business_writes: 20,
      row_approvals_created: 20, row_approvals_consumed: 20, expected_deltas: deltas, price_history_delta: 0 };
    let reads = 0;
    let observedIdempotencyTransition = null;
    const engine = {
      readState: async () => (++reads === 1 ? { records: [record, ...confirmations.map((row) => ({ offer: { id: row.offer_id } }))] } : { records: [] }),
      buildReviewQueueRun: async (_target, _state, selection) => selection ? runPlan : null,
      buildIdempotencyRun: async (_target, _state, transition) => { observedIdempotencyTransition = transition; return { classification: { rows: [{ offer_id: "900", action: "VERIFY_NO_CHANGE" }] } }; },
      validate: async () => [{ result: { valid: true } }],
      registrationRequest: () => ({ children: [child] }),
      register: async () => ({ result: { status: "REGISTERED" } }),
      approveAndExecute: async () => [{ result: receipt }],
    };
    if (scenario.retailer !== "whey-okay") engine.prepareSequentialParentApproval = async () => ({ status: "APPROVED" });
    const checkpoints = [];
    const client = { rpc: async (_name, args) => { checkpoints.push(args); return { data: { status: args.p_new_status }, error: null }; } };
    const rows = plannedRows.map((row) => ({
      offer_id: row.offer_id, retailer_id: review.retailer_id, mapping_id: row === changed ? "800" : row.offer_id,
      offer_product_id: "700", offer_variant_id: "600", mapping_product_id: "700", mapping_variant_id: "600",
      external_product_id: "500", external_variant_id: "400", external_sku: null, external_gtin: null, external_options: null,
      price: "10.0", shipping_cost: "3.99", total_price: "13.990", in_stock: true, url: scenario.url, external_url: scenario.url,
      last_checked_at: "2029-12-31T00:00:00.000Z",
    }));
    const baseline = { result: "PASS", kind: "retailer-offer-refresh-db-baseline",
      profile: scenario.retailer, snapshot: { rows, row_count: rows.length, price_history_count: 0 } };
    baseline.evidence_hash = baselineHash(baseline);
    const after = { ...baseline.snapshot, rows: rows.map((row) => ({ ...row, in_stock: row.offer_id !== "900", last_checked_at: capturedAt })) };
    const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_SERVER_URL: "https://github.com", GITHUB_RUN_ID: "123", GITHUB_SHA: "d".repeat(40), NEXT_PUBLIC_SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "control", WHEY_OKAY_REFRESH_VALIDATOR_DATABASE_URL: "validator", [`${scenario.rolePrefix}_VALIDATOR_DATABASE_URL`]: "validator", [`${scenario.rolePrefix}_APPROVER_DATABASE_URL`]: "approver", [`${scenario.rolePrefix}_EXECUTOR_DATABASE_URL`]: "executor" };
    const request = { id: scenario.executionRequestId, review_id: 77, retailer_id: review.retailer_id, retailer_slug: scenario.retailer, operation_type: "UPDATE_STOCK", review_fingerprint: review.source_row_fingerprint, plan_fingerprint: review.plan_fingerprint, idempotency_key: "e".repeat(64), requested_by: "authenticated-admin", requested_at: "2030-01-01T00:01:00.000Z", status: "DISPATCHED" };
    const report = await run({ reviewItemId: "77", executionRequestId: scenario.executionRequestId, retailer: scenario.retailer, reviewFingerprint: review.source_row_fingerprint, reviewPlanFingerprint: review.plan_fingerprint, executionIdempotencyKey: "e".repeat(64), mode: "review-queue" }, { env, client, engine, outDir, loadControlState: async () => ({ review, request }),
      runPostflight: async (options) => {
        if (options.mode === "baseline") return baseline;
        const execution = JSON.parse(fs.readFileSync(options.execution, "utf8"));
        if (scenario.retailer !== "whey-okay") {
          assert.deepEqual(execution.executions, [receipt]);
          assert.throws(() => verifyPostflight(baseline, after, { ...execution, transaction_scoped_verification: undefined }),
            /Missing transaction-scoped refresh evidence/);
          assert.throws(() => verifyPostflight(baseline, after, { ...execution, executions: [{ ...receipt, business_writes: 19 }] }),
            /Invalid committed child receipt deltas/);
        }
        return verifyPostflight(baseline, after, execution);
      },
    });
    assert.equal(report.result, "PASS");
    assert.equal(report.database_writes, 20);
    assert.deepEqual(report.executed_offer_ids, ["900"]);
    assert.equal(report.freshness_confirmation_offer_ids.length, 19);
    assert.equal(observedIdempotencyTransition.offer_id, "900");
    assert.equal(observedIdempotencyTransition.before_in_stock, true);
    assert.equal(observedIdempotencyTransition.after_in_stock, false);
    assert.deepEqual(checkpoints.map((row) => row.p_new_status), ["EXECUTING", "EXECUTING", "EXECUTED"]);
    assert.equal(checkpoints[1].p_checkpoint, "POSTFLIGHT_PASSED");
    assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, "control");
    assert.equal(env.RETAILER_REFRESH_PROFILE, scenario.retailer === "10-reps" ? "10reps" : scenario.retailer);
  }
});

test("shared retailer Review Queue worker recovery needs an exact receipt and fresh idempotency", async (t) => {
  const { createHash } = require("node:crypto");
  const { canonicalJson } = require("./lib/canonical-json");
  const { deltasForChanges, sumDeltas } = require("./lib/retailer-offer-sync/action-contract");
  const { baselineHash, hash, verifyPostflight } = require("./retailer-offer-refresh-postflight");
  const { recoveryOfferFingerprint, restoreCommittedEvidence, run } = require("./automation-review-postflight-recovery");
  const sha = value => createHash("sha256").update(value).digest("hex");
  const id = "99999999-9999-4999-8999-999999999999", offerId = "1";
  const missing = "Missing transaction-scoped refresh evidence";
  const url = "https://example.test/offer";
  const beforeRows = Array.from({ length: 20 }, (_, index) => {
    const key = String(index + 1);
    return { offer_id: key, mapping_id: key, retailer_id: "9", offer_product_id: key, offer_variant_id: key,
      mapping_product_id: key, mapping_variant_id: key, external_product_id: key, external_variant_id: key,
      external_sku: null, external_gtin: null, external_options: null, price: "10", shipping_cost: "1",
      total_price: "11", in_stock: key !== offerId, external_url: url, url, last_checked_at: "2026-12-13T00:00:00Z" };
  });
  const snapshot = { row_count: 20, price_history_count: 0, rows: beforeRows };
  const baseline = { result: "PASS", kind: "retailer-offer-refresh-db-baseline", profile: "fit-house", snapshot };
  baseline.evidence_hash = baselineHash(baseline);
  const after = { ...snapshot, rows: beforeRows.map(row => ({ ...row, in_stock: true, last_checked_at: "2026-12-14T05:37:00Z" })) };
  const deltas = sumDeltas(beforeRows.map(row => ({ expected_deltas: deltasForChanges({ stock: row.offer_id === offerId }) })));
  const execution = { result: "PASS_WITH_REVIEW", approved_mapping_count: 20, executed_plan_count: 20, executable_plan_count: 20,
    execution_offer_ids: beforeRows.map(row => row.offer_id), review_rows: [], review_row_count: 0, blocked_row_count: 0, expected_deltas: deltas };
  const postflight = { result: "FAIL", reason: missing, baseline_hash: baseline.evidence_hash, postflight_hash: hash(after), snapshot: after };
  const originals = Object.fromEntries(Object.entries({ baseline, execution, postflight }).map(([key, value]) => [key, Buffer.from(JSON.stringify(value))]));
  const request = { id, review_id: "77", status: "FAILED", last_checkpoint: "EXECUTION_FAILED", retailer_slug: "fit-house",
    retailer_id: 9, run_id: "101", commit_sha: "b".repeat(40), review_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64),
    before_state_hash: baseline.evidence_hash, error_code: missing, database_writes: 20, idempotency_key: "c".repeat(64) };
  const approved = { ...beforeRows[0], retailer_product_id: offerId, product_id: offerId, product_variant_id: offerId };
  const review = { id: 77, offer_id: offerId, retailer_product_id: offerId, review_status: "FAILED", execution_id: id,
    operation_type: "UPDATE_STOCK", source_row_fingerprint: request.review_fingerprint, plan_fingerprint: request.plan_fingerprint,
    before_state: approved, proposed_state: { ...approved, in_stock: true } };
  const proof = { kind: "automation-review-committed-receipt-recovery-v1", execution_request_id: id, review_id: "77", retailer_id: "9",
    original_run_id: request.run_id, original_commit_sha: request.commit_sha,
    review_fingerprint: request.review_fingerprint, plan_fingerprint: request.plan_fingerprint, baseline_hash: baseline.evidence_hash,
    original_sha256: Object.fromEntries(Object.entries(originals).map(([key, bytes]) => [key, sha(bytes)])),
    offer_fingerprints: Object.fromEntries(after.rows.map(row => [row.offer_id, recoveryOfferFingerprint(row)])),
    receipt: { status: "APPLIED", child_plan_id: "child-1", run_id: "applied-1", recovery_manifest_id: "manifest-1",
      row_approvals_created: 20, row_approvals_consumed: 20, business_writes: 20, price_history_delta: 0, expected_deltas: deltas,
      execution_fingerprint: "d".repeat(64), actual_migration_fingerprint: "e".repeat(64) } };
  const approvedDigest = sha(canonicalJson(proof));
  const verify = (overrides = {}) => restoreCommittedEvidence({ request, review, originals, proof, approvedDigest, ...overrides });
  assert.equal(verify().verified.stock_change_count, 1);
  assert.throws(() => verify({ approvedDigest: "0".repeat(64) }), /RECOVERY_RECEIPT_OWNER_APPROVAL_MISMATCH/);
  assert.throws(() => verify({ originals: { ...originals, postflight: Buffer.concat([originals.postflight, Buffer.from("\n")]) } }),
    /RECOVERY_RECEIPT_ORIGINAL_BINDING_DRIFT/);
  assert.throws(() => verify({ review: { ...review, proposed_state: { ...review.proposed_state, price: "12" } } }),
    /DATABASE_BASELINE_DRIFT_PRICE/);
  const otherOffer = { ...proof, offer_fingerprints: { ...proof.offer_fingerprints, 20: "0".repeat(64) } };
  assert.throws(() => verify({ proof: otherOffer, approvedDigest: sha(canonicalJson(otherOffer)) }), /RECOVERY_RECEIPT_OFFER_STATE_DRIFT/);

  const tmp = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "review-receipt-closeout-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  for (const [name, bytes] of Object.entries(originals)) fs.writeFileSync(path.join(tmp, `${id}-${name}.json`), bytes);
  fs.writeFileSync(path.join(tmp, `REVIEW-QUEUE-APPLIED-${id}.json`), JSON.stringify(proof));
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "102", GITHUB_SHA: "f".repeat(40),
    NEXT_PUBLIC_SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "test-only",
    AUTOMATION_REVIEW_RECOVERY_REQUEST_ID: id, AUTOMATION_REVIEW_RECOVERY_EVIDENCE_SHA256: approvedDigest };
  const calls = [];
  const client = {
    from: name => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({
      data: name === "automation_review_execution_requests" ? request : review,
    }) }) }) }),
    rpc: async (name, args) => { calls.push({ name, args }); return { data: { status: "EXECUTED" } }; },
  };
  const recover = (action, options = {}) => run({ mode: "recover", executionRequestId: id, artifactDirectory: tmp }, {
    env, client, evidenceDirectory: tmp, outDir: path.join(tmp, action),
    engine: { readState: async () => ({}), buildIdempotencyRun: async () => ({ classification: { rows: [{ offer_id: offerId, action }] } }) },
    runPostflight: async ({ execution: filename }) => verifyPostflight(baseline, after, JSON.parse(fs.readFileSync(filename, "utf8"))),
    ...options,
  });
  await assert.rejects(recover("NO_FRESH_SOURCE"), /RECOVERY_IDEMPOTENCY_FAILED/);
  await assert.rejects(recover("EVIDENCE_NOT_APPROVED", { env: { ...env, AUTOMATION_REVIEW_RECOVERY_EVIDENCE_SHA256: "" } }),
    /RECOVERY_ORIGINAL_POSTFLIGHT_DRIFT/);
  assert.equal(calls.length, 0);
  const completed = await recover("VERIFY_NO_CHANGE");
  assert.equal(completed.catalogue_writes, 0);
  assert.equal(completed.recovery_evidence_sha256, approvedDigest);
  assert.deepEqual(calls.map(call => call.name), ["reconcile_automation_review_verified_postflight"]);
  assert.equal(calls[0].args.p_evidence.idempotency_result, "PASS");
  for (const [name, bytes] of Object.entries(originals)) assert.deepEqual(fs.readFileSync(path.join(tmp, `${id}-${name}.json`)), bytes);
});

test("Review Queue stale-state hashing canonicalizes equivalent timestamps without losing microseconds", () => {
  const { hash } = require("./automation-review-ebay-worker");
  assert.equal(
    hash({ offer: { last_checked_at: "2026-08-30T14:11:22.619000Z" }, source_captured_at: "2026-08-30T14:11:23Z" }),
    hash({ offer: { last_checked_at: "2026-08-30T14:11:22.619Z" }, source_captured_at: "2026-08-30T15:11:23+01:00" }),
  );
  assert.notEqual(hash({ last_checked_at: "2026-08-30T14:11:22.619001Z" }), hash({ last_checked_at: "2026-08-30T14:11:22.619000Z" }));
});

test("eBay Review Queue execution accepts database UTC-offset source capture timestamps", () => {
  const { normalizeApprovedSourceCapturedAt } = require("./ebay-offer-refresh");
  const now = new Date("2026-10-05T00:00:00.000Z");
  assert.equal(normalizeApprovedSourceCapturedAt("2026-10-04T11:27:18.176+00:00", "2687", now), "2026-10-04T11:27:18.176Z");
  assert.equal(normalizeApprovedSourceCapturedAt("2026-10-04T12:27:18+01:00", "2687", now), "2026-10-04T11:27:18.000Z");
  assert.throws(() => normalizeApprovedSourceCapturedAt("2026-10-06T00:00:00.000Z", "2687", now), /Approved source capture timestamp is invalid for offer 2687/);
  assert.throws(() => normalizeApprovedSourceCapturedAt("2026-10-04T11:27:18.176123+00:00", "2687", now), /Approved source capture timestamp is invalid for offer 2687/);
});

test("eBay workflow leaves Review Queue execution to the single shared queue worker", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github", "workflows", "ebay-offer-refresh.yml"), "utf8");
  assert.match(workflow, /execution_mode:[\s\S]*options: \[catalogue-refresh, review-queue-reconciliation\]/);
  assert.doesNotMatch(workflow, /review-execution:|automation-review-ebay-worker\.js|execution_request_id:|execution_idempotency_key:/);
});

test("review execution coordinator delegates protected execution and blocks drift or replay", async () => {
  const { coordinateReviewExecution, transitionAllowed, capabilityFor, hash } = require("./lib/automation-review-execution-coordinator");
  const now = new Date("2026-08-30T15:00:00.000Z");
  const before = { offer: { price: "10.00", shipping_cost: "0.00", total_price: "10.00", in_stock: true, url: "https://example.test/p", last_checked_at: "2026-08-29T00:00:00.000Z" } };
  const after = { offer: { ...before.offer, last_checked_at: "2026-08-30T14:59:00.000Z" } };
  const item = { id: "1", retailer_id: "12", offer_id: "2539", review_status: "APPROVED", decision_actor: "owner", operation_type: "VERIFY_NO_CHANGE", expires_at: "2026-08-31T00:00:00.000Z", source_row_fingerprint: "a".repeat(64), before_state: before, proposed_state: after };
  const calls = [];
  const plan = { operation_type: "VERIFY_NO_CHANGE", before_state: before, after_state: after, expected_deltas: { price_history: 0 }, fingerprint: "b".repeat(64) };
  const adapter = {
    authorize: async () => true,
    capture: async () => ({ fingerprint: item.source_row_fingerprint, captured_at: "2026-08-30T14:59:00.000Z" }),
    loadDatabaseState: async () => before,
    buildProtectedPlan: async () => plan,
    approveProtectedPlan: async () => (calls.push("approve"), { approval_id: "approval-1" }),
    applyProtectedPlan: async () => (calls.push("apply"), { executed: true }),
    postflight: async () => (calls.push("postflight"), { result: "PASS" }),
    idempotency: async () => (calls.push("idempotency"), { result: "PASS" }),
  };
  const dryRun = await coordinateReviewExecution({ reviewItem: item, actor: "owner", adapter, now });
  assert.equal(dryRun.result, "READY"); assert.equal(dryRun.database_writes, 0); assert.deepEqual(calls, []);
  const result = await coordinateReviewExecution({ reviewItem: item, actor: "owner", adapter, now, mode: "apply", checkpoint: async (status) => (calls.push(status), "execution-1") });
  assert.equal(result.result, "PASS");
  assert.deepEqual(calls, ["EXECUTING", "approve", "apply", "postflight", "idempotency", "EXECUTED"]);
  const failedCalls = [];
  await assert.rejects(() => coordinateReviewExecution({ reviewItem: item, actor: "owner", adapter: { ...adapter, postflight: async () => ({ result: "BLOCK" }) }, now, mode: "apply", checkpoint: async (status) => (failedCalls.push(status), "execution-2") }), /DB_POSTFLIGHT_FAILED/);
  assert.deepEqual(failedCalls, ["EXECUTING", "FAILED"]);
  const deferred = await coordinateReviewExecution({ reviewItem: item, actor: "owner", adapter: { ...adapter, idempotency: async () => { const error = new Error("timeout"); error.code = "SOURCE_TIMEOUT"; throw error; } }, now, mode: "apply", checkpoint: async () => "execution-3" });
  assert.equal(deferred.result, "PASS_IDEMPOTENCY_DEFERRED");
  await assert.rejects(() => coordinateReviewExecution({ reviewItem: { ...item, source_row_fingerprint: "c".repeat(64) }, actor: "owner", adapter, now }), /SOURCE_FINGERPRINT_DRIFT/);
  await assert.rejects(() => coordinateReviewExecution({ reviewItem: { ...item, review_status: "FAILED" }, actor: "owner", adapter, now }), /REVIEW_NOT_APPROVED/);
  await assert.rejects(() => coordinateReviewExecution({ reviewItem: { ...item, retailer_id: "4", operation_type: "UPDATE_PRICE" }, actor: "owner", adapter, now }), /RETAILER_OPERATION_UNSUPPORTED/);
  assert.equal(transitionAllowed("PENDING", "APPROVED"), true);
  assert.equal(transitionAllowed("FAILED", "EXECUTING"), false);
  assert.equal(capabilityFor("1", "VERIFY_NO_CHANGE"), null);
  assert.equal(hash(before), hash(JSON.parse(JSON.stringify(before))));
});

test("automation review publisher is exact, idempotent and targets only the review queue", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts", "publish-automation-review-queue.js"), "utf8");
  assert.match(source, /OWNER_APPROVED_REVIEW_QUEUE_EXACT_375/);
  assert.match(source, /retailer_id,offer_id,source_row_fingerprint/);
  assert.match(source, /already_present/);
  assert.match(source, /Review seed retailer binding mismatch/);
  assert.match(source, /catalogue_writes: 0/);
  assert.doesNotMatch(source, /\.from\("(?:products|product_variants|retailer_products|offers|price_history)"\)/);
});

test("Discount review reconciliation expires exact stale evidence without catalogue access", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts", "reconcile-automation-review-queue.js"), "utf8");
  const { validateEvidencePayload } = require("./reconcile-automation-review-queue");
  const owner = require("../docs/rollouts/automation-reliability-owner-pack-2026-08-30.json");
  const zero = { products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 0 };
  const commercial = { offer_price_updates: 0, offer_shipping_updates: 0, offer_total_updates: 0, offer_stock_updates: 0, offer_url_updates: 0, mapping_url_updates: 0, mapping_updated_at_updates: 0 };
  const evidence = validateEvidencePayload({ result: "PASS", target: "production", approved_mapping_count: 109, review_row_count: 0, blocked_row_count: 0, classification: { VERIFY_NO_CHANGE: 109 }, expected_deltas: { row_count_deltas: zero, logical_field_deltas: commercial } }, owner);
  assert.equal(evidence.staleOfferIds.length, 47);
  assert.match(source, /EXPIRE_DISCOUNT_STALE_EVIDENCE_EXACT_47/);
  assert.match(source, /review_status: "EXPIRED"/);
  assert.match(source, /new_review_rows: 0/);
  assert.doesNotMatch(source, /\.from\("(?:products|product_variants|retailer_products|offers|price_history)"\)/);
});
