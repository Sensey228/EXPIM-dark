"""Start the local application on an available port and open the browser."""
import webbrowser
from werkzeug.serving import make_server
from app import app

if __name__ == '__main__':
    with make_server('127.0.0.1', 0, app, threaded=True) as server:
        url = f'http://127.0.0.1:{server.server_port}/'
        print('EXPIM', url, '  Ctrl+C to stop', flush=True)
        webbrowser.open(url)
        server.serve_forever()

