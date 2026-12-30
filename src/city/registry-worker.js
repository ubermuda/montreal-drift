import { loadRegistry, loadBixiRows } from './contribution-data.js';
import { prepare, results } from './registry-filters.js';

const perPage = 24;
async function start() {
  const { rows, notes, drive } = await loadRegistry();
  const data = prepare(rows);
  const present = row => row && { ...row, drive:drive(row) };
  let previous, matches;
  self.onmessage = async ({data:state,ports}) => {
    // Only an explicit button click supplies this port. Never let shared
    // links trigger a network request or modify the local search index.
    if (ports.length) {
      const port = ports[0];
      try {
        const stations = await loadBixiRows({live:true});
        port.postMessage(stations.find(row => row.id === state.station)?.provenance ?? null);
      } catch {
        port.postMessage(null);
      } finally {
        port.close();
      }
      return;
    }
    const key = JSON.stringify([state.q,state.render,state.status,state.category,state.area,state.presence,state.fidelity,state.confidence,state.business,state.pilot]);
    if (previous !== key) {
      matches = results(data,state);
      previous = key;
    }
    const pages = Math.max(1,Math.ceil(matches.length/perPage));
    const page = Math.min(pages,state.page);
    const start = (page-1)*perPage;
    self.postMessage({ request:state.request, pages, page, count:matches.length,
      rows:matches.slice(start,start+perPage).map(present), detail:present(data.byId.get(state.id)) });
  };
  self.postMessage({ summary:data.summary, notes });
}
start().catch(error => { console.error(error); self.postMessage({failed:true}); });
