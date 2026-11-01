"""One-time distribution job. No application sources or signing keys required."""
import hashlib
import json
import os
import pathlib
import urllib.parse
import urllib.request

REPO = 'fagnerlemes/DeckStudio'
assert os.environ['GITHUB_REPOSITORY'] == REPO
API = 'https://api.github.com/repos/' + REPO
ROOT = pathlib.Path('.publication')
manifest = json.loads((ROOT / 'manifest.json').read_text())
assert manifest['version'] == '1.1.3'
token = os.environ['GH_TOKEN']

def request(method, url, body=None, raw=False):
    data = body if raw else (json.dumps(body).encode() if body is not None else None)
    headers = {'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json', 'User-Agent': 'DeckStudio-release-1.1.3', 'X-GitHub-Api-Version': '2022-11-28'}
    if data is not None:
        headers['Content-Type'] = 'application/octet-stream' if raw else 'application/json'
    with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers, method=method), timeout=180) as response:
        result = response.read()
        return json.loads(result) if result else None

def api(method, path, body=None):
    return request(method, API + path, body)

def digest(data):
    return hashlib.sha256(data).hexdigest().upper()

assert api('GET', '/git/ref/heads/main')['object']['sha'] == manifest['expectedHead'], 'Main changed; review before publishing'
files = manifest['files']
assert len(files) == 7 and len([x for x in files if x['name'].endswith('.exe')]) == 2
# Reuse the already published third-party archive, verifying its original hash.
licenses = ROOT / 'TERCEIROS.zip'
if not licenses.exists():
    with urllib.request.urlopen('https://github.com/fagnerlemes/DeckStudio/releases/download/v1.0.1/TERCEIROS.zip', timeout=180) as response:
        licenses.write_bytes(response.read())
for item in files:
    assert pathlib.Path(item['name']).name == item['name']
    data = (ROOT / item['name']).read_bytes()
    assert len(data) == item['bytes'] and digest(data) == item['sha256'], 'Staged file mismatch: ' + item['name']
releases = api('GET', '/releases?per_page=100')
current = next((r for r in releases if r['tag_name'] == 'v1.1.3'), None)
if current:
    assert current['draft'], 'Published 1.1.3 already exists; refusing replacement'
else:
    current = api('POST', '/releases', {'tag_name': 'v1.1.3', 'target_commitish': manifest['publicCommit'], 'name': 'Deck Studio 1.1.3', 'body': manifest['releaseNotes'], 'draft': True, 'prerelease': False})
for item in files:
    existing = next((x for x in current['assets'] if x['name'] == item['name']), None)
    if existing:
        assert existing['size'] == item['bytes'] and existing.get('digest', '').upper() == 'SHA256:' + item['sha256'], 'Existing asset differs'
        continue
    url = current['upload_url'].split('{')[0] + '?name=' + urllib.parse.quote(item['name'])
    asset = request('POST', url, (ROOT / item['name']).read_bytes(), raw=True)
    assert asset['size'] == item['bytes'] and asset.get('digest', '').upper() == 'SHA256:' + item['sha256'], 'Uploaded asset differs'
    print('Uploaded and verified:', item['name'], flush=True)
current = api('GET', '/releases/' + str(current['id']))
assert {a['name'] for a in current['assets']} == {a['name'] for a in files}, 'Unexpected release assets'
current = api('PATCH', '/releases/' + str(current['id']), {'draft': False, 'make_latest': 'true'})
assert api('GET', '/releases/latest')['id'] == current['id']
# Check every download anonymously before removing any previous release.
for asset in current['assets']:
    item = next(x for x in files if x['name'] == asset['name'])
    with urllib.request.urlopen(asset['browser_download_url'], timeout=180) as response:
        assert digest(response.read()) == item['sha256'], 'Public download mismatch'
    print('Anonymous download verified:', item['name'], flush=True)
with urllib.request.urlopen('https://github.com/' + REPO + '/releases/latest/download/latest.json', timeout=90) as response:
    assert json.load(response)['version'] == '1.1.3'
assert api('GET', '/git/ref/heads/main')['object']['sha'] == manifest['expectedHead'], 'Main changed during publication'
api('PATCH', '/git/refs/heads/main', {'sha': manifest['publicCommit'], 'force': False})
assert api('GET', '/git/ref/heads/main')['object']['sha'] == manifest['publicCommit']
# Fixed, user-authorized old release IDs; never delete an unexpected release.
old = {430010473: 'v1.0.2', 429526367: 'v1.0.1', 429521532: 'v1.0.0'}
for release in releases:
    if release['id'] not in old:
        continue
    assert release['tag_name'] == old[release['id']]
    api('DELETE', '/releases/' + str(release['id']))
    api('DELETE', '/git/refs/tags/' + release['tag_name'])
    print('Removed previous release:', release['tag_name'], flush=True)
remaining = api('GET', '/releases?per_page=100')
assert len(remaining) == 1 and remaining[0]['tag_name'] == 'v1.1.3'
print('Release, updater, guide images and consolidated history published successfully.', flush=True)
# This removes only the temporary distribution branch, never main or a tag.
assert os.environ['GITHUB_REF'] == 'refs/heads/publication/1.1.3'
api('DELETE', '/git/refs/heads/publication/1.1.3')
