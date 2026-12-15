// Our changes to waterfall-tools, applied to the npm release when
// tools/buildWaterfallTools.js bundles it. The npm package ships only
// minified code, so each change is a find and replace on that code.
// Make the real change in our fork (github.com/soulgalore/waterfall-tools)
// and send it upstream; keep the patch here until a release has it.
//
// The build fails when the installed waterfall-tools is not `version`,
// or when a `find` does not match exactly once, so an update can never
// silently drop a fix. After an update: remove the patches that the new
// release has, and find the new minified code for the others.

export const version = '0.4.0';

export const patches = [
  {
    name: 'Connection ids are per page',
    why: 'Browsertime starts a new browser for each run, so a HAR with many runs uses the same connection ids on every page. waterfall-tools kept one connection for each id, so a later page got the connect and TLS times of the first page, drawn far off its time axis. The first page that uses an id keeps it, other pages get "<page>:<id>", and getHar() gives back the id from the HAR.',
    fork: 'har-connections-per-page',
    replacements: [
      {
        find: 'let i=0;if(e.entries&&Array.isArray(e.entries)){for(const t of e.entries){const e=`req_${i++}`;const r=t.pageref',
        replace:
          'let i=0;const sitespeedConnectionPages={};if(e.entries&&Array.isArray(e.entries)){for(const t of e.entries){const e=`req_${i++}`;const r=t.pageref'
      },
      {
        find: 'if(!c&&t._connectionIdentifier!==undefined&&t._connectionIdentifier!==-1&&t._connectionIdentifier!=="-1")c=t._connectionIdentifier.toString();',
        replace:
          'if(!c&&t._connectionIdentifier!==undefined&&t._connectionIdentifier!==-1&&t._connectionIdentifier!=="-1")c=t._connectionIdentifier.toString();const sitespeedHarConnection=c;if(c){if(sitespeedConnectionPages[c]===undefined)sitespeedConnectionPages[c]=r;if(sitespeedConnectionPages[c]!==r)c=`${r}:${c}`}'
      },
      {
        // Keep the id from the HAR for getHar(), the detail panel reads it
        find: 'connection_id:c,dns_query_id:a',
        replace:
          'connection_id:c,connection_label:sitespeedHarConnection!==c?sitespeedHarConnection:undefined,dns_query_id:a'
      },
      {
        find: 'connection:n.connection_id?n.connection_id.toString():""',
        replace:
          'connection:(n.connection_label||n.connection_id||"").toString()'
      }
    ]
  }
];
