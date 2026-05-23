import os
from app.app import create_app

from dotenv import load_dotenv
load_dotenv()

app = create_app()

if __name__ == '__main__':
    PORT = int(os.getenv("PORT", 5000))
    app.run(host="0.0.0.0", port=PORT, debug=False)