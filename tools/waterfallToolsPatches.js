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
  },
  {
    name: 'Click on a long task',
    why: 'A click in the Long Tasks lane gave onClick(null), so the report could not tell which task was clicked. draw() now records the box of each long task, and a click on one calls onClick(null, { event, longTask: { startTime, endTime } }). The first argument stays as before, so old callers are not changed. The cursor is a pointer over a long task, so the user can see that it is clickable. The report uses it to open the task on the CPU tab.',
    fork: 'long-task-click',
    replacements: [
      {
        find: 'this.ctx.scale(s,s);',
        replace: 'this.ctx.scale(s,s);this._longTaskHits=[];'
      },
      {
        // The inner const e hides the task, so keep it first
        find: 'a.forEach(e=>{const s=Math.floor(S(A(e[0])));',
        replace:
          'a.forEach(e=>{const sitespeedTask=e;const s=Math.floor(S(A(e[0])));'
      },
      {
        find: 'if(r>e){this.ctx.fillStyle=d;this.ctx.fillRect(e,x+1,r-e,n-2)}}})}else{const e=O._browser_main_thread',
        replace:
          'if(r>e){this.ctx.fillStyle=d;this.ctx.fillRect(e,x+1,r-e,n-2);this._longTaskHits.push({x1:e,x2:r,y1:x,y2:x+n,startTime:sitespeedTask[0],endTime:sitespeedTask[1]})}}})}else{const e=O._browser_main_thread'
      },
      {
        find: 'const t=this._getInteractionTarget(e.offsetX,e.offsetY);this.options.onClick(t?{index:t.index,request:this.rawEntries[t.index],event:e}:null)}});',
        replace:
          'const t=this._getInteractionTarget(e.offsetX,e.offsetY);const sitespeedLongTask=t?null:this._getLongTaskTarget(e.offsetX,e.offsetY);if(sitespeedLongTask){this.options.onClick(null,{event:e,longTask:sitespeedLongTask})}else{this.options.onClick(t?{index:t.index,request:this.rawEntries[t.index],event:e}:null)}}});'
      },
      {
        // Show that a long task is clickable
        find: 'this.canvas.addEventListener("mousemove",e=>{if(this.dragZoom&&this.dragZoom.active)return;',
        replace:
          'this.canvas.addEventListener("mousemove",e=>{if(this.dragZoom&&this.dragZoom.active)return;this.canvas.style.cursor=typeof this.options.onClick==="function"&&this._getLongTaskTarget(e.offsetX,e.offsetY)?"pointer":"";'
      },
      {
        find: '_getHoverPayload(e,t,n){',
        replace:
          '_getLongTaskTarget(e,t){const n=(this._longTaskHits||[]).find(s=>e>=s.x1&&e<=s.x2&&t>=s.y1&&t<=s.y2);return n?{startTime:n.startTime,endTime:n.endTime}:null}_getHoverPayload(e,t,n){'
      }
    ]
  },
  {
    name: 'Long tasks before FCP',
    why: 'The Long Tasks lane started at First Contentful Paint, so a task that ended before FCP was not drawn at all. On a Wikipedia replay the longest task (424 ms, just before FCP) was only on the CPU tab. Total Blocking Time does not count those tasks, so the part before FCP is grey and the part after FCP is red as before. A click on the grey part also opens the task. Comes after "Click on a long task", because it changes the code of that patch.',
    fork: 'long-tasks-before-fcp',
    replacements: [
      {
        find: 'const d=i.longTask||"rgb(255, 82, 62)";',
        replace:
          'const d=i.longTask||"rgb(255, 82, 62)";const sitespeedBeforeFcp=i.longTaskBeforeFcp||"rgb(160, 160, 160)";'
      },
      {
        find: 'if(i>t.labelsWidth){const e=Math.max(t.labelsWidth+1,o,s);const r=Math.min(t.canvasWidth-1,i);if(r>e){this.ctx.fillStyle=d;this.ctx.fillRect(e,x+1,r-e,n-2);this._longTaskHits.push({x1:e,x2:r,y1:x,y2:x+n,startTime:sitespeedTask[0],endTime:sitespeedTask[1]})}}',
        replace:
          'if(i>t.labelsWidth){const sitespeedStart=Math.max(t.labelsWidth+1,s);const sitespeedBeforeEnd=Math.min(t.canvasWidth-1,i,o);if(sitespeedBeforeEnd>sitespeedStart){this.ctx.fillStyle=sitespeedBeforeFcp;this.ctx.fillRect(sitespeedStart,x+1,sitespeedBeforeEnd-sitespeedStart,n-2)}const e=Math.max(t.labelsWidth+1,o,s);const r=Math.min(t.canvasWidth-1,i);if(r>e){this.ctx.fillStyle=d;this.ctx.fillRect(e,x+1,r-e,n-2)}if(r>sitespeedStart)this._longTaskHits.push({x1:sitespeedStart,x2:r,y1:x,y2:x+n,startTime:sitespeedTask[0],endTime:sitespeedTask[1]})}'
      }
    ]
  }
];
