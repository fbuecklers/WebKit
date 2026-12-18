import json
import time


# Counts the requests per key. With `read`, returns the count without counting.
def main(request, response):
    key = request.GET.first(b"key").decode()
    stash = request.server.stash
    with stash.lock:
        count = stash.take(key) or 0
        if request.GET.first(b"read", None) is not None:
            stash.put(key, count)
            return [(b"Content-Type", b"application/json"), (b"Cache-Control", b"no-store")], json.dumps(count)
        stash.put(key, count + 1)
    time.sleep(1)
    return [(b"Content-Type", b"text/html"), (b"Cache-Control", b"no-store")], "network"
