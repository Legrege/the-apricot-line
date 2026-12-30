// An original fictional archive. The model selects a passage; only its authored
// words can reach the voice channel. Each passage has an inspectable source.
export const opening = "You've reached The Apricot Line, an AI performance of a fictional family archive. I'm June. There's a jar on the table and a blue ticket in my pocket. Which shall we open?";
export const unknown = "I didn't leave a memory about that. Shall we open the blue ticket, or go back to the jam jar?";
export const identity = "I'm an AI voice reading June's fictional archive. You can ask where a story came from, or hang up whenever you like.";
export const memories = [
  {
    id: 'jar', source: 'Recipe card, front',
    text: "My first batch slid straight off the toast. I called it sunshine syrup and served it over ice cream. For the next batch I put a saucer in the freezer. Want my trick?",
    examples: ['Open the jar', 'Tell me the jam story', 'What did you cook?', 'the apricot preserves', 'the recipe', 'Tell me about your failed batch', 'Did your first jam batch come out well?', 'What happened to the homemade jam?', 'Was the apricot jam a success?'],
    next: 'saucer'
  },
  {
    id: 'saucer', source: 'Recipe card, margin note',
    text: "Drop a little jam onto the cold saucer. Wait a breath, then push it with your finger. If the surface wrinkles like a little bedsheet, take the pan off the heat.",
    examples: ['How do I know the jam is ready?', 'what is the cold plate test?', 'Tell me your trick', 'why a saucer', 'when should I stop cooking?', 'how to check if it will set']
  },
  {
    id: 'ticket', source: 'Blue railway ticket, reverse',
    text: "That ticket bought me one stop. My sister boarded for the coast, and I hadn't finished saying goodbye. So I jumped on after her in my floury apron. One stop was all the money in my pocket.",
    examples: ['Open the blue ticket', 'the ticket', 'tell me about the train', 'what happened at the station?', 'the railway journey', 'where did your sister go?', 'tell me about your apron'],
    next: 'message'
  },
  {
    id: 'message', source: 'Blue railway ticket, handwritten message',
    text: "I wrote her three words on the back. Send me weather. She did, every Sunday. One postcard said only, Rain coming sideways. I knew exactly how she sounded saying it.",
    examples: ['what did you write on the ticket?', 'what did the postcard say?', 'what did you tell her?', 'did your sister write back?', 'what were the three words?', 'what happened after goodbye?']
  }
];
export const intents = {
  identity: ['are you a real person?', 'are you really June?', 'is this really my grandmother?', 'are you alive?', 'is this artificial intelligence?', 'who am I speaking to?'],
  source: ['where did that story come from?', 'where did that memory come from?', 'what is the source?', 'is that in the archive?', 'how do you know?', 'where is that written?'],
  next: ['yes tell me more', 'go on', 'yes please', 'what happened next?', 'continue the story', 'sure', 'please do', 'okay'],
  repeat: ['say that again', 'repeat the last part', 'I missed that', 'can I hear it again?'],
  end: ['goodbye', 'please end the call', 'hang up now', 'bye for now'],
  unknown: ['who won the election?', 'what is my name?', 'did you meet my father?', 'are you proud of me?', 'what was your wedding like?', 'what is the stock price?', 'did you ever live in Paris?', 'what happened after you died?', 'what year were you born?']
};
export const labels = Object.fromEntries([...memories.map(m => [m.id, m.examples]), ...Object.entries(intents)]);
export function reply(intent, lastId) {
  const previous = memories.find(m => m.id === lastId);
  if (intent === 'end') return { end: true };
  if (intent === 'source') return { text: previous ? "That comes from the " + previous.source.toLowerCase() + " in June's fictional archive." : "This archive holds a recipe card and a blue railway ticket. Which one would you like to hear?", key: previous ? 'source-' + previous.id : 'source' };
  if (intent === 'identity') return { text: identity, key: 'identity' };
  if (intent === 'repeat' && !previous) return { text: opening, key: 'opening' };
  const id = intent === 'repeat' ? lastId : intent === 'next' ? previous?.next : intent;
  const memory = memories.find(m => m.id === id);
  if (memory) return { id, key: id, text: memory.text };
  if (intent === 'next' && previous) return { key: 'last-page', text: "That's the last line on this side. Shall we try the other keepsake?" };
  return { key: 'unknown', text: unknown };
}
export function passages() {
  const items = [{ key: 'opening', text: opening }, ...memories.map(m => reply(m.id)), ...memories.map(m => reply('source', m.id))];
  return items.concat(reply('source'), reply('identity'), reply('unknown'), reply('next', 'saucer'));
}
