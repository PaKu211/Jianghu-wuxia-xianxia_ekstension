#!/usr/bin/env python3
"""Optimize authored Voyage image assets without resizing.

`imageUrl` in New World.json is a *relative* uploads/... storage key, not
an absolute CDN URL. Pass --base-url ONLY when its origin is verified, or
place original PNG files beneath --source-dir/uploads/... .

By default, export only initially known images to the runtime manifest.
No private entities or hidden upload paths are shipped to the client.
"""
import argparse
import hashlib
import io
import json
import pathlib
import urllib.parse
import urllib.request

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
WORLD = ROOT / 'worldpack' / 'New World.json'
CODEX = ROOT / 'worldpack' / 'codex-region-urls.json'


def relative_image_path(value):
    if not isinstance(value, str):
        return None
    text = value.lstrip('/')
    parts = pathlib.PurePosixPath(text).parts
    if (not parts or parts[0] != 'uploads' or
            any(part in ('', '.', '..') for part in parts) or
            not text.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')) or
            urllib.parse.urlsplit(text).scheme or '?' in text or '#' in text):
        return None
    return text


def exported_sources(world):
    results = {'regions': {}, 'locations': {}}
    for kind, group, field in [('regions', 'regions', 'map'),
                               ('locations', 'locations', 'establishingShot')]:
        for name, item in sorted(world[group].items()):
            if item.get('initialKnown') is False:
                continue
            metadata = (item.get('images') or {}).get(field) or {}
            source = relative_image_path(metadata.get('imageUrl'))
            if source:
                results[kind][name] = source
    return results


def _retrieve(key, base_url, source_dir, max_bytes):
    local = source_dir / key
    if local.is_file():
        if local.stat().st_size > max_bytes:
            raise ValueError('SOURCE_TOO_LARGE')
        return local.read_bytes()
    if not base_url:
        return None
    base = urllib.parse.urlsplit(base_url)
    if base.scheme != 'https' or not base.netloc or base.username or base.password:
        raise ValueError('BASE_URL_MUST_BE_HTTPS')
    url = urllib.parse.urljoin(base_url.rstrip('/') + '/', key)
    request = urllib.request.Request(url, headers={'User-Agent':'Jianghu-Image-Optimizer/1.0'})
    with urllib.request.urlopen(request, timeout=18) as response:
        if urllib.parse.urlsplit(response.url).scheme != 'https':
            raise ValueError('INSECURE_REDIRECT')
        payload = response.read(max_bytes + 1)
    if len(payload) > max_bytes:
        raise ValueError('SOURCE_TOO_LARGE')
    return payload


def _retrieve_codex(url, max_bytes):
    """Fetch only whitelisted Codex map WebPs, reject SPA HTML fallbacks.

    This is an explicit opt-in build step, never run inside the extension.
    """
    parsed = urllib.parse.urlsplit(url)
    if (parsed.scheme != 'https' or parsed.netloc != 'thesealedheavens.pages.dev'
            or not parsed.path.startswith('/img/rgn/') or not parsed.path.endswith('.webp')
            or parsed.query or parsed.fragment or parsed.username or parsed.password):
        raise ValueError('UNTRUSTED_CODEX_IMAGE_URL')
    req = urllib.request.Request(url,headers={
        'User-Agent':'JianghuImageBuild/0.4 (offline asset preparation)',
        'Accept':'image/webp,image/avif,image/*;q=0.8'})
    with urllib.request.urlopen(req,timeout=18) as resp:
        redirected = urllib.parse.urlsplit(resp.url)
        if redirected.scheme != 'https' or redirected.netloc != 'thesealedheavens.pages.dev':
            raise ValueError('UNTRUSTED_CODEX_IMAGE_REDIRECT')
        content_type = resp.headers.get('Content-Type','').split(';')[0].strip().lower()
        if content_type != 'image/webp':
            raise ValueError('CODEX_NOT_WEBP: '+content_type)
        raw = resp.read(max_bytes+1)
    if len(raw) > max_bytes: raise ValueError('SOURCE_TOO_LARGE')
    if len(raw)<12 or not raw.startswith(b'RIFF') or raw[8:12]!=b'WEBP':
        raise ValueError('CODEX_INVALID_WEBP_MAGIC')
    return raw


def optimize_image(data, quality):
    with Image.open(io.BytesIO(data)) as image:
        image.load()
        if image.width * image.height > 50_000_000:
            raise ValueError('PIXEL_COUNT_EXCEEDED')
        dims = (image.width, image.height)
        # Avoid compositing transparency or changing original pixel dimensions.
        rgba = image.convert('RGBA' if 'A' in image.getbands() else 'RGB')
        out = io.BytesIO()
        rgba.save(out, format='WEBP', quality=quality, method=6, exact=True)
        encoded = out.getvalue()
    with Image.open(io.BytesIO(encoded)) as verify:
        assert verify.size == dims, 'DIMENSION_CHANGED'
    return encoded, dims


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-dir', type=pathlib.Path, default=ROOT / 'original-images')
    parser.add_argument('--output-dir', type=pathlib.Path, default=ROOT / 'worldpack' / 'images')
    parser.add_argument('--manifest', type=pathlib.Path, default=ROOT / 'worldpack' / 'image-assets.json')
    parser.add_argument('--base-url', default='', help='VERIFIED HTTPS origin where the uploads/... path exists')
    parser.add_argument('--category', choices=['regions', 'locations', 'all'], default='regions')
    parser.add_argument('--from-codex', action='store_true', help='Download verified official region WebPs from the Codex (requires internet)')
    parser.add_argument('--only', default='', help='Exact authored name (e.g. Central Plains)')
    parser.add_argument('--quality', type=int, default=82)
    parser.add_argument('--max-bytes', type=int, default=25_000_000)
    parser.add_argument('--manifest-only', action='store_true')
    args = parser.parse_args(argv)
    if not 1 <= args.quality <= 100: parser.error('--quality must be 1..100')
    world = json.loads(WORLD.read_text(encoding='utf8'))
    sources = exported_sources(world)
    codex = json.loads(CODEX.read_text(encoding='utf8'))['regions']
    result = {'format':'jianghu-image-assets-v1', 'regions':{}, 'locations':{}}
    before=after=processed=0
    failures=[]
    for category, records in sources.items():
        for name, key in records.items():
            item = {'sourcePath':key}
            if category == 'regions' and name in codex:
                item['siteUrl'] = codex[name]
            if args.category in ('all',category) and (not args.only or args.only==name) and not args.manifest_only:
                try:
                    raw = _retrieve(key, args.base_url, args.source_dir, args.max_bytes)
                    origin = 'voyage-local' if (args.source_dir / key).is_file() else 'voyage-source'
                    if raw is None and args.from_codex and category == 'regions':
                        raw = _retrieve_codex(codex[name],args.max_bytes)
                        origin = 'codex-site'
                    if raw is not None:
                        compressed, dims = optimize_image(raw, args.quality)
                        identifier = pathlib.PurePosixPath(key).stem
                        use_webp = len(compressed) < len(raw)
                        suffix = '.webp' if use_webp else pathlib.PurePosixPath(key).suffix.lower()
                        rel = pathlib.PurePosixPath('images') / category / f'{identifier}{suffix}'
                        dest = args.output_dir / category / f'{identifier}{suffix}'
                        dest.parent.mkdir(parents=True,exist_ok=True)
                        payload=compressed if use_webp else raw
                        dest.write_bytes(payload)
                        item.update({'localPath':rel.as_posix(), 'width':dims[0],'height':dims[1],
                                     'originalBytes':len(raw),'optimizedBytes':len(payload),
                                     'sha256':hashlib.sha256(payload).hexdigest(), 'origin':origin})
                        processed+=1;before+=len(raw);after+=len(payload)
                except Exception as error:
                    failures.append({'category':category,'name':name,'reason':str(error)[:140]})
            if 'localPath' not in item:
                # Preserve previously optimized files when source is offline or rebuilding a subset.
                identifier = pathlib.PurePosixPath(key).stem
                for suffix in ('.webp', pathlib.PurePosixPath(key).suffix.lower()):
                    f = args.output_dir/category/(identifier+suffix)
                    if f.is_file():
                        rel=pathlib.PurePosixPath('images')/category/f.name
                        with Image.open(f) as im: w,h=im.size
                        content=f.read_bytes()
                        item.update({'localPath':rel.as_posix(),'width':w,'height':h,
                                     'optimizedBytes':len(content),'sha256':hashlib.sha256(content).hexdigest()})
                        break
            result[category][name]=item
    args.manifest.parent.mkdir(parents=True,exist_ok=True)
    args.manifest.write_text(json.dumps(result,sort_keys=True,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    print(json.dumps({'authoredPaths':{k:len(v) for k,v in sources.items()},
                      'optimizedNow':processed,'originalBytes':before,'newBytes':after,
                      'byteReductionPercent':round((1-after/before)*100,2) if before else None,
                      'failures':failures[:20],'manifest':str(args.manifest)},indent=2))
    return 0 if not failures else 1


if __name__ == '__main__':
    raise SystemExit(main())
