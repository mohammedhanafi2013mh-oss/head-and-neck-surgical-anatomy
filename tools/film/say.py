# Speaks sentences for a film's narration with the Kokoro-82M voice (Apache-2.0); each becomes <name>.wav.
#   python3 tools/film/say.py "name|0.92|The sentence." ["name2|0.92|Another."]
# Needs: pip install kokoro-onnx soundfile; KOKORO_DIR holding kokoro-q8.onnx
# (the joined parts of npm "kokoro-q8-shards") and voices.npz (the voices of
# npm "kokoro-local-runtime", one array per voice).
import os, sys, soundfile as sf
from kokoro_onnx import Kokoro

K = os.environ['KOKORO_DIR']
k = Kokoro(f'{K}/kokoro-q8.onnx', f'{K}/voices.npz')
for name, speed, text in [a.split('|') for a in sys.argv[1:]]:
    samples, rate = k.create(text, voice='af_heart', speed=float(speed), lang='en-us')
    sf.write(name + '.wav', samples, rate)
    print(name, round(len(samples) / rate, 2), 's')
