import { randomUUID } from 'node:crypto'

const samples = [
    ['Ananya Rao', 'Backend Engineer', 'Redis caching and PostgreSQL transactions', 'Completed'],
    ['Kabir Shah', 'Product Designer', 'Figma and usability testing', 'Scheduled'],
    ['Mira Patel', 'Frontend Engineer', 'React performance and accessibility', 'Ready'],
    ['Arjun Mehta', 'Backend Engineer', 'Kafka and Node.js APIs', 'Scheduled'],
    ['Zoya Khan', 'Product Designer', 'Design systems and onboarding', 'Completed'],
    ['Rohan Das', 'Frontend Engineer', 'React component testing', 'Ready'],
    ['Neha Singh', 'Backend Engineer', 'SQL indexing and query plans', 'Completed'],
    ['Ishan Roy', 'Frontend Engineer', 'WebSockets and session management', 'Scheduled']
]
export function questions(role, skills) {
    return ['For the ' + role + ' role, tell me about a project involving ' + skills + '.',
        'Which part did you personally own and how did you measure its impact?',
        'What alternative did you consider, and why did you choose this approach?',
        'What failed during testing and how did you verify your fix?']
}
function simulate(c) {
    const answers = ['I used ' + c.skills + ' in a prototype for our internal dashboard.',
        'I owned the first version and compared task completion times before and after.',
        'We considered a full redesign but chose a smaller pilot to get feedback earlier.',
        'The first test missed users on slower connections. I repeated it with network throttling.']
    return { transcript: c.questions.map((q, i) => ({ q, a: answers[i] })), report: 'The sample answer describes a pilot and a second test under network throttling. Ask for the actual baseline, sample size and measured change before drawing conclusions.' }
}

export async function interviews(store, notify) {
    const { insert, addUser, update } = store
    async function candidate(org, name, role, skills, status = 'Ready', at = null, evidence = [], description = '') {
        const c = { id: randomUUID(), org, name, role, skills, status, at, questions: questions(role, skills), evidence, description }
        if (evidence.length) c.questions[0] = 'Your résumé mentions “' + evidence[0] + '”. What challenge did you solve and what was your contribution?'
        if (status === 'Completed') Object.assign(c, simulate(c))
        await insert(c)
        return c
    }
    if (await addUser('demo@hireflow.local', '', 'demo', 'admin')) {
        for (const [i, [n, r, s, state]] of samples.slice().reverse().entries()) {
            await candidate('demo', n, r, s, state, state === 'Ready' ? null : Date.now() + (state === 'Scheduled' ? 1 : -1) * (i + 1) * 3600000)
        }
    }
    async function advance(c) {
        let changed
        if (c.status === 'Scheduled') changed = await update(c, { ...c, status: 'Running', at: Date.now() + 3500 })
        if (c.status === 'Running') changed = await store.complete(c, { ...c, ...simulate(c), status: 'Completed' })
        if (changed) notify(c.org)
    }
    return { candidate, advance }
}
