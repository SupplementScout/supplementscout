# Local workspace maintenance

## Check available space

Check free space before a large build or before creating another worktree.
On Windows, run this in the checkout. The reading uses free bytes on the
checkout's drive and reports GiB.

```powershell
$drive = [System.IO.DriveInfo]::new((Get-Location).Drive.Root)
'{0:N1} GiB free' -f ($drive.AvailableFreeSpace / 1GB)
```

Below 40 GiB, review the workspace and expected build size before starting.
Below 25 GiB, defer large builds and new worktrees pending an owner decision.
Check again after substantial work. Investigate sustained growth by category
and count a shared directory only at its physical location.

## Keep test output separate from evidence

Use `scripts/test-helpers/test-artifact-directory.js` for new disposable test
output. It creates a private directory below `tmp/tst/` and records ownership
before the test writes data. Await readers and child processes before returning
from the test. A stopped process can leave a marked directory for review.
Treat old or unrecognised directories as owner data until reviewed.

Keep production artifacts, approvals, raw feeds, retained fixtures and audit
reports in their existing locations. In particular, retailer output and the
integration review exported by Quality Gate have their own retention and
publication contracts.

## Close a worktree

1. Prefer a clean, unused existing checkout when it can be reused while
   preserving work isolation. Record its current path, branch, HEAD and owner
   before selecting the base for new work.
2. For a potential closeout, confirm the task and PR status and stop sessions or
   processes using that exact checkout. Check for staged and unstaged changes,
   untracked and ignored files, nested repositories, and retained evidence.
3. Confirm unique commits and detached HEAD are reachable from a durable
   reference. Review junctions, symlinks and Git alternates in both directions.
   Resolve any dependency or data question with the owner. A merged PR alone
   does not qualify the checkout for removal.
4. Present the exact path and what would be removed for separate owner
   approval. Recheck the same findings immediately before any approved removal.
   Use Git's worktree removal without force and verify that retained references
   and dependencies still resolve. Keep this procedure per checkout.
