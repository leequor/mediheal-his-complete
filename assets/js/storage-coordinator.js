// Same-origin, in-memory handoff of values already committed to localStorage.
// The domain modules remain the record owners; this worker never invents or saves records.
const committed = new Map();
let revision = null;
const previous = new Set();
onconnect = event => {
  const port = event.ports[0];
  port.onmessage = message => {
    const data = message.data || {};
    if (data.type === 'publish') {
      if (data.reset) { committed.clear(); previous.clear(); revision = null; }
      Object.entries(data.values || {}).forEach(([key, value]) => committed.set(key, value));
      if (data.revision) {
        if (revision) previous.add(revision);
        revision = data.revision;
        if (previous.size > 256) previous.delete(previous.values().next().value);
      }
      if (data.id) port.postMessage({id:data.id,ok:true});
    } else if (data.type === 'read') {
      port.postMessage({id:data.id,ok:true,values:Object.fromEntries(committed),revision,previous:[...previous]});
    }
  };
  port.start();
};

