#Genesis utilities

This site provides various utilities for Genesis players.
You can view the source code [here](https://github.com/zizuph/genutils).


# Exporting your data

The export window javascript provides you a popup window where you
can pick and choose which triggers, aliases, userdata (hunt/herb
scripts, etc.) get packaged up into a single bundle.  This bundle
can then be imported to Genesis Remastered, allowing you to continue
playing without rebuilding everything from scratch.

Step 1:
Create an alias (export).  Use this javascript:

```javascript
  // Dynamic dependency loaders
  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${url}"]`);
      if (existing) {
        if (existing.dataset.loaded === 'true') {
          resolve();
        } else {
          existing.addEventListener('load', resolve);
          existing.addEventListener('error', reject);
        }
        return;
      }
      const script = document.createElement('script');
      script.src = url;
      script.onload = () => {
        script.dataset.loaded = 'true';
        resolve();
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

function token() {
  let arr = mud.gmcp["core.token"];
  return arr[0]+arr[1]+arr[2]+arr[3]+arr[4]+arr[5]+arr[6]+arr[7];
}

loadScript("https://zizuph.github.io/genutils/exportWindow.js").then(() => 
  {
    window.exportWindow(mud.gmcp["char.login"].name, token());
});
```

Step 2:
Type 'export' to run the alias while you are logged in.

You will then see the export window.
All of your web client data is available, and you can pick and choose
whatever you want to bundle.  Click on the 'Export' button when you are ready, and
it will download a .json file to your computer that contains all of your
data.  You have full control, and nothing leaves your computer.

Step 3:
Delete the 'export' alias when you are done with it.

