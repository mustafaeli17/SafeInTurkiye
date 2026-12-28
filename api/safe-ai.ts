import { pilotHandler, type PilotRequest } from '../server/safeAiPilot.js'

const run = pilotHandler(process.env, fetch)
type Reply = {setHeader(k:string,v:string):void;status(n:number):Reply;json(body:unknown):void}

export default async function handler(req:PilotRequest,res:Reply) {
  res.setHeader('Cache-Control','private, no-store, max-age=0')
  res.setHeader('Vary','Authorization, Origin')
  res.setHeader('X-Robots-Tag','noindex, nofollow')
  const {status,body}=await run(req)
  res.status(status).json(body)
}
