export async function sendDuePersonalDeskReminders({db, authorize, send, validEmail}, preview=false){
  const now=new Date().toISOString();
  const due=(await db.prepare(`SELECT r.id deskId,t.key taskIndex,t.value task
    FROM records r,json_each(r.payload,'$.tasks') t
    WHERE r.kind='personalDesk' AND json_extract(t.value,'$.reminderStatus')='queued'
      AND json_extract(t.value,'$.done')=0 AND json_extract(t.value,'$.scheduledFor')<=?
    ORDER BY json_extract(t.value,'$.scheduledFor') LIMIT 20`).bind(now).all()).results;
  const report={due:due.length,accepted:0,failed:0,unconfirmed:0,queued:0};
  if(preview||!due.length)return report;
  const token=await authorize();
  for(let start=0;start<due.length;start+=5){
    await Promise.all(due.slice(start,start+5).map(async row=>{
      const task=JSON.parse(row.task);
      if(!validEmail(task.reminderRecipient))return;
      const path='$.tasks['+Number(row.taskIndex)+']';
      const locked=await db.prepare(`UPDATE records SET payload=json_set(payload,?, 'sending',?,?),updated=?
        WHERE id=? AND kind='personalDesk' AND json_extract(payload,?)=?
        AND json_extract(payload,?)='queued' AND json_extract(payload,?)=0`)
        .bind(path+'.reminderStatus',path+'.reminderAttemptAt',now,crypto.randomUUID(),row.deskId,
          path+'.id',task.id,path+'.reminderStatus',path+'.done').run();
      if(!locked.meta.changes)return;
      let status='unconfirmed';
      try{
        const response=await send(task.reminderRecipient,token);
        if(response.status===202)status='accepted';
        else if(response.status===429)status='queued';
        else if(response.status>=400&&response.status<500)status='failed';
      }catch{}
      await db.prepare(`UPDATE records SET payload=json_set(payload,
        '$.tasks['||(SELECT t.key FROM json_each(payload,'$.tasks') t WHERE json_extract(t.value,'$.id')=?)||'].reminderStatus',?),updated=?
        WHERE id=? AND kind='personalDesk' AND EXISTS(SELECT 1 FROM json_each(payload,'$.tasks') t
          WHERE json_extract(t.value,'$.id')=? AND json_extract(t.value,'$.reminderStatus')='sending'
            AND json_extract(t.value,'$.reminderAttemptAt')=?)`)
        .bind(task.id,status,crypto.randomUUID(),row.deskId,task.id,now).run();
      report[status]++;
    }));
  }
  return report;
}

