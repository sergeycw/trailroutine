#!/bin/sh
# The key of the code that the web tests check (.github/workflows/web-tests.yml): the git hashes of the app, of the
# bundle check, of the test workflow and of the two files of the account service that web/src/statistics/events.test.ts
# reads, in HEAD. Equal files give an equal key in any commit, so the merge commit that a
# pull request tests and the commit of master after the merge have one key, if nothing else changed web/ between them.
# check-web.yml saves the key as the artifact web-tested-<key>, and deploy-pages.yml looks for it.
# A new input of the web tests outside web/ must be added here, else the deploy trusts tests of other code.
set -eu

cd "$(dirname "$0")/.."
tree=$(git ls-tree HEAD -- web scripts/check-no-author-hosts.mjs .github/workflows/web-tests.yml \
    workers/account/src/usage-events.js workers/account/statistics-report.js)
# git ls-tree says nothing about a path that is not in the commit: a renamed file would silently leave the key
if [ "$(echo "$tree" | wc -l)" -ne 5 ]; then
    echo "web-tests-key: 5 paths expected, git ls-tree gave:" >&2
    echo "$tree" >&2
    exit 1
fi
echo "$tree" | git hash-object --stdin
