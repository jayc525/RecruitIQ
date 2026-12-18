// Offline preview only. No credentials, network request or real contact details.
export function preview(c){
 return {
  method:'POST',url:'https://api.callkaro.ai/call/outbound',
  body:{agent_id:'<AGENT_ID>',to_number:'<VERIFIED_TEST_NUMBER>',
   metadata:{interview_id:c.id,name:'<TEST_NAME>',role:c.role,
    ...Object.fromEntries(c.questions.map((q,i)=>['question'+(i+1),q]))}}
 }
}
export function readCallEnded(event){
 const d=event?.data
 if(event?.event!=='call_ended'||!d?.callSid||!d.call_metadata?.interview_id)
 throw new Error('Expected a call_ended event with interview metadata')
 return {providerId:d.callSid,interviewId:d.call_metadata.interview_id,
 transcript:d.transcription??null,recording:d.recordingUrl??null,reason:d.hangup_reason??null}
}
