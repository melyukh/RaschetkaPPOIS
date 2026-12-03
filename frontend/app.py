import webview

webview.create_window("ПДД Тренажёр", "index.html", width=900, height=860, min_size=(480, 600))
webview.start(http_server=True)
