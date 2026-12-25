echo highland angus belted hereford jersey longhorn holstein brahman | tr ' ' '\n' | xargs -P3 -I{} sh -c '/tmp/bv/bin/python cow.py {} /tmp/r/f/{}.png 720 24 .9 2 > f/{}.log 2>&1; echo {} $?'
