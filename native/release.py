"""Prepare a release of Life Progress for the Android app.

1. Copies the web files listed in sw.js into native/www (what the next APK will contain).
2. Writes updates/life-progress-<build>.zip and updates/app.json, which installed apps download by themselves.

Before running: raise the number in sw.js (CACHE) and in native.js (APP_BUILD), both the same.
A new APK is only needed when something in native/ changes; then raise versionCode in
native/android/app/build.gradle and, once the APK is on GitHub Releases, "code" and "url" in native/shell.json.
"""
import hashlib
import json
import os
import re
import shutil
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
read = lambda p: open(p, encoding='utf-8').read()

sw = read('sw.js')
build = int(re.search(r'life-progress-v(\d+)', sw).group(1))
app_build = int(re.search(r'const APP_BUILD = (\d+)', read('native.js')).group(1))
assert build == app_build, f'sw.js says {build}, native.js says {app_build}'
files = [f for f in re.findall(r"'([^']+)'", sw.split('APP_FILES = [')[1].split('];')[0]) if f != './']
for src in re.findall(r'<script src="([^"]+)"', read('index.html')):
    assert src in files, f'{src} is missing in sw.js'

shutil.rmtree('native/www', ignore_errors=True)
for f in files:
    os.makedirs(os.path.dirname('native/www/' + f), exist_ok=True)
    shutil.copyfile(f, 'native/www/' + f)

os.makedirs('updates', exist_ok=True)
for old in os.listdir('updates'):
    if old.endswith('.zip'):
        os.remove('updates/' + old)
name = f'updates/life-progress-{build}.zip'
with zipfile.ZipFile(name, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in files:
        info = zipfile.ZipInfo(f, (2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, open(f, 'rb').read())
shell = json.loads(read('native/shell.json'))
data = {'build': build, 'file': name, 'sha256': hashlib.sha256(open(name, 'rb').read()).hexdigest(),
        'minShell': shell['minShell'], 'shell': {'code': shell['code'], 'url': shell['url']}}
with open('updates/app.json', 'w', encoding='utf-8', newline='\n') as f:
    json.dump(data, f, indent=2)
print(f'content {build}: {len(files)} files, {os.path.getsize(name) // 1024} KB, app {shell["code"]}')
