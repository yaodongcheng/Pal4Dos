"""Build separate silent frame banks for the two local showcase edits."""
import base64
import json
from pathlib import Path
import cv2

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/atlas/reference'


def pack(stream, out, count, width):
    out.mkdir(exist_ok=True, parents=True)
    group = []
    for i in range(count):
        ok, frame = stream.read()
        if not ok:
            raise ValueError(f'Frame {i} unavailable')
        thumb = cv2.resize(frame, (width, 240), interpolation=cv2.INTER_AREA)
        ok, data = cv2.imencode('.jpg', thumb, [cv2.IMWRITE_JPEG_QUALITY, 86])
        if not ok:
            raise ValueError(f'Frame {i} could not be encoded')
        group.append('data:image/jpeg;base64,' + base64.b64encode(data).decode())
        if i % 60 == 59 or i == count-1:
            path = out / f'{i//60}.js'
            path.write_text('window.atlasData(document.currentScript,' + json.dumps(group) + ');', encoding='ascii')
            group = []
    print(out.name, count, 'preview frames without audio')


def main():
    banks = {(1444,1080,5478): (OUT,5478,320),
             (1152,720,10888): (OUT/'magic',5053,384)}
    found = set()
    for source in (ROOT/'input/video').glob('*.mp4'):
        stream = cv2.VideoCapture(str(source))
        try:
            key = tuple(round(stream.get(i)) for i in (3,4,7))
            if key not in banks or abs(stream.get(5)-30) > .001:
                continue
            if key in found:
                raise ValueError(f'Ambiguous video edit {key}')
            found.add(key)
            pack(stream, *banks[key])
        finally:
            stream.release()
    if not found:
        raise ValueError('Expected a supported local 30 fps showcase')


if __name__ == '__main__':
    main()
