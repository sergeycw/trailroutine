#!/bin/sh
# The key of the code that the web tests check (.github/workflows/web-tests.yml): the git hashes of the app, of the
# bundle check and of the test workflow in HEAD. Equal files give an equal key in any commit, so the merge commit that a
# pull request tests and the commit of master after the merge have one key, if nothing else changed web/ between them.
# check-web.yml saves the key as the artifact web-tested-<key>, and deploy-pages.yml looks for it.
# A new input of the web tests outside web/ must be added here, else the deploy trusts tests of other code.
set -eu

cd "$(dirname "$0")/.."
tree=$(git ls-tree HEAD -- web scripts/check-no-author-hosts.mjs .github/workflows/web-tests.yml)
# git ls-tree says nothing about a path that is not in the commit: a renamed file would silently leave the key
if [ "$(echo "$tree" | wc -l)" -ne 3 ]; then
    echo "web-tests-key: 3 paths expected, git ls-tree gave:" >&2
    echo "$tree" >&2
    exit 1
fi
echo "$tree" | git hash-object --stdin
