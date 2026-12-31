"""Match PALSound lines against the local P24 recording. No audio is exported."""
from pathlib import Path
import json

import av
import numpy as np
from scipy.signal import fftconvolve

BASE=Path(__file__).resolve().parents[1]
RATE=3000

def waveform(path):
    with av.open(str(path)) as video:
        converter=av.AudioResampler(format='flt',layout='mono',rate=RATE)
        samples=[buf.to_ndarray().ravel() for frame in video.decode(audio=0)
                 for buf in converter.resample(frame)]
    return np.diff(np.hstack(samples))

def main():
    audio=waveform(BASE/'input/video/M19-P24.mp4')
    cursor=0
    matches={}
    for n in range(46619,46884):
        source=BASE/'dist/battle'/f'{n}.mp3'
        if not source.exists(): continue
        line=waveform(source)
        start=max(0,cursor-8*RATE)
        segment=audio[start:start+136*RATE]
        if len(segment)<len(line): break
        cross=fftconvolve(segment,line[::-1],mode='valid')
        power=np.r_[0,np.cumsum(segment**2,dtype=float)]
        energy=power[len(line):]-power[:-len(line)]
        confidence=cross/np.sqrt(np.maximum(energy,1e-5)*(line@line))
        best=int(np.argmax(confidence))
        if confidence[best]<.28 or start+best<=cursor: continue
        cursor=start+best
        matches[n]=[round(cursor/RATE,2),round(float(confidence[best]),2),round(len(line)/RATE,2)]
    dest=BASE/'docs/.local/m19/sync.json'
    dest.parent.mkdir(exist_ok=True,parents=True)
    dest.write_text(json.dumps(matches,indent=1),encoding='utf8')
    print(len(matches),'audio matches',dest)

if __name__=='__main__':
    main()
