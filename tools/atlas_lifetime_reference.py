"""Compare the local 30 fps skill showcase with atlas_lifetime_browser.mjs captures."""
import csv
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/.local/stunts/lifetime"
PAIRS = {148:1.74, 172:2.42, 175:2.60, 195:3.25, 199:3.35, 202:3.45,
         205:3.55, 212:3.80, 218:4.00, 224:4.18}


def main():
    path, = (ROOT / "input/video").glob("*.mp4")
    video = cv2.VideoCapture(str(path))
    if (video.get(3), video.get(4), video.get(5)) != (1444, 1080, 30):
        raise ValueError("Expected the supplied 1444x1080, 30 fps clip")
    OUT.mkdir(exist_ok=True, parents=True)
    video.set(cv2.CAP_PROP_POS_FRAMES, 144)
    rows = []
    with (OUT / "reference.csv").open("w", newline="") as f:
        csvout = csv.writer(f)
        csvout.writerow(["frame", "video_seconds", "wrist_bright_pixels", "tip_bright_pixels"])
        for n in range(144, 231):
            ok, frame = video.read()
            if not ok:
                raise ValueError(f"Frame {n} unavailable")
            b,g,r = cv2.split(frame)
            bright = (r>238) & (g>202) & (b>90)
            csvout.writerow([n, round(n/30, 4), bright[667:861,831:1020].sum() if n<174 else "",
                             bright[100:455,445:775].sum() if n>=174 else ""])
            if n not in PAIRS:
                continue
            t = PAIRS[n]
            still = cv2.imread(str(OUT / f"{t:.2f}.jpg"))
            reference = cv2.resize(frame, (480,360), interpolation=cv2.INTER_AREA)
            label = np.full((34,960,3), (29,29,17), np.uint8)
            for x, text in [(12,f"PAL4   #{n}   {n/30:.2f} s"), (492,f"Atlas   {t:.2f} s")]:
                cv2.putText(label,text,(x,23),cv2.FONT_HERSHEY_SIMPLEX,.61,(169,217,255),1,cv2.LINE_AA)
            rows.append(np.vstack([label, np.hstack([reference,still])]))
    video.release()
    for name, indices in [("charge",[0,1,2]),("release",[3,4,5,6]),("afterglow",[7,8,9]),
                          ("comparison",[3,5,7,9])]:
        cv2.imwrite(str(OUT / (name+".jpg")),np.vstack([rows[i] for i in indices]))


if __name__ == "__main__":
    main()
