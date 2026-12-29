/** Prints a made-up plan for the watch app on a simulator, starting an hour from now. With "ask", someone is waiting for an answer. */
const at = new Date(Date.now() + 36e5), day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, D = day(at);
const item = (n, title, place, time, kid, driver, open, color) => ({ id: String(n), day: D, date: D, title, place, at: Math.floor(at / 1000) + n * 3600, time, kid, driver, open, color });
console.log(JSON.stringify({
  ...(process.argv[2] === 'ask' ? { asks: [{ id: 'q', title: 'Can you take Leo?', note: 'Swimming', when: 'Today, 4:30pm', from: 'Sarah', color: '#FFCF4A' }] } : {}),
  items: [item(0, 'Swimming', 'Leisure Centre', '4:30pm', 'Leo', '', true, '#FFCF4A'), item(1, 'Ballet', 'Church hall', '5:30pm', 'Mia', 'Mum', false, '#74D9AE'), item(2, 'Family dinner', '', '6:30pm', 'Everyone', '', false, '#DDE5E1')],
  packTitle: 'Pack tonight', pack: [['Goggles', false], ['Towel', true], ['Ballet shoes', false]].map(([title, on], k) => ({ event: '0', day: D, title, on, color: k < 2 ? '#FFCF4A' : '#74D9AE' })),
}));
