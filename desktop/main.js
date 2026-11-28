// SmartPOS desktop shell. It opens the built web app from local files in a native window.
// The app is served on a custom app://smartpos/ address. That host name is not "localhost", so the web app
// uses its built-in demo data (in-browser mock API) instead of calling a server. There is no .NET backend inside this installer.
const { app, BrowserWindow, protocol, net, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const ROOT = path.join(__dirname, 'web-dist');
app.whenReady().then(() => {
  protocol.handle('app', req => {
    const p = decodeURIComponent(new URL(req.url).pathname);
    let file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) return new Response('Forbidden', { status: 403 });
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, 'index.html'); // single-page app routes
    return net.fetch(pathToFileURL(file).toString());
  });
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1280, height: 820, title: 'SmartPOS (demo)', webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.loadURL('app://smartpos/');
});
app.on('window-all-closed', () => app.quit());
