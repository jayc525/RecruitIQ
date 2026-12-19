import {evaluation} from '../backend/services/evaluation.js'

if (!process.env.GROQ_API_KEY?.trim() || !process.env.GROQ_MODEL) {
  console.error('Groq settings missing. Save .env and recreate the app container.')
  process.exitCode = 1
} else {
  try {
    const findings = await evaluation({
      role: 'Backend engineer',
      transcript: [{q:'How did you handle duplicate bookings?',a:'I used a unique database constraint.'}]
    }, async (url, options) => {
      const response = await fetch(url, options)
      if (!response.ok) console.error('Groq HTTP status', response.status)
      return response
    })
    console.log('Groq connected. Verified transcript quotes:', findings.length)
  } catch {
    console.error('Groq check failed. Check network, model access, quota and response format.')
    process.exitCode = 1
  }
}
