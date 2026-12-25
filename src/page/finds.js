/* ---------- what a line of your notes is: a prayer, something to practice, a question, or a ministry book ----------
   These only read the words. A line can be left out by hand, or put in by tagging it #prayer, #practice or #question. */
const NAME =
    '(?:Lord(?: Jesus)?|Father(?: God)?|God|Jesus|Abba(?: Father)?|(?:Holy |Life-giving )?Spirit|Triune God)',
  LEAD = '(?:(?:O|Oh|Dear|Yes|Amen|Hallelujah|Praise You|Thank [Yy]ou|Please),? )*',
  VOICE = new RegExp(
    `^${LEAD}${NAME}(?:,|!| (?:I|we|You|you|may|make|let|please|thank|we|teach|show|keep|help|give|gain|save|lead|deal|train|fill|open|forgive|cleanse|draw|turn|transform|circumcise|expose|remind|strengthen|work|be|do|grant|cause|saturate|constrain|bring|have|come|shine|search|speak|bless|remove|renew|cover|guard|touch|only|they|this|when|whenever|even|today|here)\\b)`,
  ),
  // “slow me down Lord”, “help me Lord!”, but not “the Lord”, “as Lord” or “Jesus is Lord”
  ASIDE =
    /(?<!\b(?:the|our|your|my|his|is|as|of|a|this|that|to|and|one|call|calling|with|by|in|for|from) )\b(?:Lord(?: Jesus)?|Father God)\b(?=[!.?,;]|$| (?:I|we|may|that|for|to|so|You|you|all|with|and|here|make|keep|let)\b)/i,
  THANKS =
    /(?:^|[.!?,;:–—-] ?|\b(?:and|we|I|can|only|just|to) )(?:hallelujah\b|(?:thank|praise|worship|bless|adore) (?:you|him|the (?:lord|father|lamb)|god|jesus)\b|glory to (?:you|him|god|the)\b|amen[,!])|\b(?:we|I) (?:just |simply |can only )?(?:praise|thank|worship|adore)\b/i,
  NOTTHANKS =
    /\b(?:say|saying|something to|need to|should|must|have to|to always|always to)\b[^.!?]*\b(?:thank|praise|worship)/i,
  PETITION =
    /^(?:(?:please|just) )?(?:(?:make|keep|show|help|forgive|lead|fill|strengthen|save|grant|give|teach|draw|cause|cover|cleanse|wash|search|shine|bring|turn|remind|gain|transform|constrain|saturate|renew|touch|bless|guard|train|deal with|work in|live in|use|free|deliver|empty|break|restore|revive|supply|speak to|shepherd|guide) (?:me|us)\b|(?:make|keep|forgive|soften|enlarge|open|search|cleanse|purify|guard|possess|occupy|turn|deal with|work|build|come into|enter|saturate|fill|be|have) (?!him\b|his\b)(?:[^.!?]*?\b)?(?:me|my|yourself)\b)/i,
  MAYI = /(?:^|[.;,–—-] ?)[Mm]ay (?:I|we|the Lord|You|Your|this|our|my)\b/;
const unquoted = t =>
  t
    .replace(/[“"][^”"]*[”"]/g, ' ')
    .replace(/\([^()]*\d[^()]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const bits = t => t.match(/[^.!?]+[.!?]*/g) || [];
const tagged = (t, w) => new RegExp(`(?:^|\\s)#(?:${w})\\b`, 'i').test(t);
function toGod(s) {
  // one sentence spoken to the Lord
  const x = s.trim().replace(/^[-–—•*→\s]+/, '');
  if (!x) return false;
  if (VOICE.test(x) || ASIDE.test(x) || MAYI.test(x)) return true;
  if (/\?$/.test(x)) return false;
  if (THANKS.test(x) && !NOTTHANKS.test(x)) return true;
  // “You” or “Your” with a capital inside a sentence, unless it is about Him
  const you = x.match(/^(.*[\p{Ll},’']) (?:You|Your|Yours|Yourself|Thee|Thy|Thine)\b/u);
  if (you && !/\b(?:he|him|his|himself)\b/i.test(you[1]) && !/^(?:tell|say|ask)\b/i.test(x)) return true;
  if (/\b(?:he|him|his|himself)\b/i.test(x)) return false;
  if (/^You (?:are|have|make|made|gave|died|love|chose)\b.*\b(?:me|us|my)\b/.test(x)) return true;
  return PETITION.test(x) && !/\b(?:your|you)\b/.test(x.replace(/\byourself\b/i, ''));
}
function isPrayer(t) {
  if (tagged(t, 'pray(?:er|ers)?')) return true;
  if (/^[“"]/.test(t)) return false;
  return bits(unquoted(t)).some(toGod);
}
const prayerKind = t =>
  /\b(?:forgive|confess|cleanse|wash|repent|deal with|expose)\b/i.test(t)
    ? 'confess'
    : /\b(?:thank|praise|hallelujah|worship|worthy)\b|\bglory to (?:you|him|god|the)\b/i.test(t) ||
        !(
          PETITION.test(t) ||
          MAYI.test(t) ||
          /\b(?:may|make|keep|show|help|give|lead|save|train|let|remind|gain|transform|strengthen|circumcise|come|work|constrain|be|teach|open|fill|(?:I|we) (?:want|set|open|present|offer|consecrate)|consecrated|don[’']t)\b/i.test(
            t,
          )
        )
      ? 'thank'
      : 'ask';

/* things to do: “Read one psalm”, “we need to call a neighbor”, “never skip the quiet time” */
const DO =
    /^(?:(?:so|and|then|just|really|also|daily|today|always|practically),? )*(?:exercise|pray|remember|confess|apply|treasure|present|spend|stay|realize|focus|enter|proclaim|declare|preach|seek|walk|abide|remain|consider|enjoy|fight|stand|follow|learn|trust|believe|hold|never|don[’']t|do not|always|let us|let[’']s|contact|shepherd|invite|visit|call (?:on|two|a|the|someone|him|her)|read|write|memorize|share (?:the|this|your|with)|speak|give|take|put|keep|set|turn|come|go|be|have(?! been)|make (?:time|it|sure|a|this)|say|pay|open|deal|live|love (?:the|one|your|God|Him|others)|say amen|find|ask|bring|build|care|serve|rest|rejoice|praise|thank|worship|forgive|repent|cooperate|eat|drink|behold|look (?:to|unto|up|away)|listen|receive|respond|study (?:the|this)|muse|meditate|pray-read|pursue|flee|submit|yield|rise|wake|get|stop|avoid|beware|prepare|practice)(?![-’'\w])(?! (?:=|→|is|are|was|were|:|sometimes|of|and commune))/i,
  NEED =
    /(?<!\b(?:that|which|why|what|as|whom) )\b(?:we|I|you|believers|christians|everyone|all of us|each of us)(?: (?:all|also|simply|just|now|really|still|then|first|always))*,? (?:need to|should|must|have to|ought to|has to)\b/i,
  NOTNEED =
    /\b(?:don[’']t|do not|doesn[’']t|didn[’']t|no longer|never|not) (?:need|have) to\b|\bshould(?:n[’']t)? have\b|\bif (?:we|you|I)\b[^,]*\b(?:need|have) to\b/i,
  OUGHT = /(?<!\b(?:that|why|what) )\b(?:our|your|the|my) [\w ]{2,24}? (?:needs? to|must|should) be\b/i;
function isWalk(t) {
  if (tagged(t, 'practice|walk|do')) return true;
  if (/^[“"]/.test(t) || /[?:]\s*$/.test(t)) return false;
  const u = unquoted(t);
  return bits(u).some(s => {
    const x = s
      .trim()
      .replace(/^[-–—•*→\s]+/, '')
      .replace(/^[\w ]{1,18}: /, '');
    if (x.split(' ').length < 3 && !/!$/.test(x)) return false;
    if (/\?$/.test(x) || toGod(x) || NOTNEED.test(x)) return false;
    return DO.test(x) || NEED.test(x) || OUGHT.test(x);
  });
}

/* questions: to ask yourself, or still to find out */
const ASK = /(?:^|[\s(])([^.!?“”"]*[^.!?“”"\s]\s?\?+)/g;
function askSpans(t) {
  // [{ s, e, t }]
  if (/^[“"]/.test(t)) return [];
  const u = t.replace(/[“"][^”"]*[”"]/g, m => ' '.repeat(m.length)); // not what Scripture or someone else asks
  return [...u.matchAll(ASK)]
    .map(m => {
      const s = m.index + m[0].length - m[1].trimStart().length;
      return { s, e: m.index + m[0].length, t: m[1].trim() };
    })
    .filter(x => /\p{L}{2}.*\s.*\p{L}/u.test(x.t) && !/\bMe\b/.test(x.t));
}
const asksIn = t => askSpans(t).map(x => x.t);
const isAsk = t => tagged(t, 'questions?|ask') || asksIn(t).length > 0;
const askKind = t =>
  /^(?:well,? |and |or |but )?(?:(?:are|do|have|am|will|did|can|would|could) (?:you|I|we)\b|how (?:much|often|long)\b|how (?:is|are) (?:your?|my|our|we)\b|when was the last|about your)/i.test(
    t.split(/[,:;]\s| [-–—] /).at(-1),
  )
    ? 'self'
    : 'find';

/* ministry books published by Living Stream Ministry */
const BNAMES = FULL.map(f => f.replace(/ /g, '\\s?')).join('|') + '|Psalm|Song of Solomon',
  PLACE =
    '(?:,?\\s*(?:#|(?:vol(?:ume)?|v|ch(?:apter|ap)?|m(?:essa|s)ges?|msgs?|lesson|pp?|pages?|sec(?:tion)?)\\b\\.?)\\s*\\d+(?:\\s?[-–]\\s?\\d+)?)*',
  BOOKRES = [
    // [pattern, its name]
    [
      new RegExp(
        `\\b(?:message|msg\\.?|ch(?:apter)?\\.?) \\d+,? (?:of |in )?(?:the )?(?:Life[- ]?[Ss]tud(?:y|ies)|LS)(?: of| on)? (${BNAMES})\\b`,
        'gi',
      ),
      m => 'Life-study of ' + tidyBook(m[1]),
    ],
    [
      new RegExp(`\\b(?:Life[- ]?[Ss]tud(?:y|ies)|LS)(?: of| on)? (?:the )?(${BNAMES})\\b${PLACE}`, 'gi'),
      m => 'Life-study of ' + tidyBook(m[1]),
    ],
    [
      new RegExp(`\\b(${BNAMES}) (?:Life[- ]?[Ss]tudy|LS)\\b${PLACE}`, 'gi'),
      m => 'Life-study of ' + tidyBook(m[1]),
    ],
    [
      new RegExp(
        `\\bCrystallization[- ]?[Ss]tudy(?: of (?:the )?(?:Epistle to the |Gospel of )?(${BNAMES}))?${PLACE}`,
        'gi',
      ),
      m => 'Crystallization-study' + (m[1] ? ' of ' + tidyBook(m[1]) : ''),
    ],
    [
      new RegExp(`\\b(?:CWWN|CWMN|(?:The )?Collected Works of Watchman Nee)\\b${PLACE}`, 'gi'),
      () => 'The Collected Works of Watchman Nee',
    ],
    [
      new RegExp(
        `\\b(?:CWWL|(?:The )?Collected Works of Witness Lee)\\b(?:,?\\s*(?:19|20)\\d\\d(?:\\s?[-–]\\s?\\d{2,4})?)?${PLACE}`,
        'gi',
      ),
      () => 'The Collected Works of Witness Lee',
    ],
    [new RegExp(`\\bHymns?,? ?#? ?\\d+(?:, (?:st|v)(?:anza|erse)?s?\\.? ?\\d+)?`, 'g'), () => 'Hymns'],
    [/\b(?:HWMR|(?:The )?Holy Word for Morning Revival)\b/g, () => 'The Holy Word for Morning Revival'],
  ];
// Titles are matched with their capitals, so “the tree of life” in a sentence stays an ordinary phrase.
const TITLES =
  'Experience of Life|Knowledge of Life|Economy of God|All-inclusive Christ|Spiritual Man|Normal Christian Life|Normal Christian Church Life|Glorious Church|Tree of Life|Kernel of the Bible|God’s New Testament Economy|Conclusion of the New Testament|Basic Revelation in the Holy Scriptures|Divine Economy|Divine Dispensing of the Divine Trinity|Organic Union in God’s Relationship with Man|Breaking of the Outer Man and the Release of the Spirit|Release of the Spirit|Messages for Building Up New Believers|Authority and Submission|Christ the Spirit, the Church the Soul|Parts of Man|Spirit and the Body|Subjective Reality of Christ|History of God in His Union with Man|Secret of God’s Organic Salvation|Christ and the Cross|Cross and the Christian Life|Vision of the Age|Vision of God’s Building|Our Human Spirit|Pray-reading the Lord’s Word|Seer of the Divine Revelation in the Present Age|Truth Lessons|Life Lessons|Lesson Book|Gospel Outlines|New Believers Series|Two Principles of Living|Genuine Ground of Oneness|God-man Living|Practical Expression of the Church'
    .split('|')
    .sort((a, b) => b.length - a.length);
const TITLERE = new RegExp(`(?:\\b[Tt]he )?\\b(${TITLES.join('|').replace(/’/g, "[’']")})\\b${PLACE}`, 'g'),
  NOTHE = /^(?:Truth|Life|Lesson|Gospel|New|Pray|Our|Messages|Authority|Christ|God[’'])/;
function tidyBook(b) {
  const w = b.toLowerCase().replace(/\s+/g, ' ');
  if (w === 'psalm') return 'Psalms';
  return FULL.find(f => f.toLowerCase().replace(/ /g, '') === w.replace(/ /g, '')) || b;
}
function booksIn(t) {
  // [{ s, e, t: the words used, b: the book }]
  const out = [],
    put = (m, b) => {
      const s = m.index,
        e = s + m[0].trimEnd().length;
      if (!out.some(o => s < o.e && e > o.s)) out.push({ s, e, t: t.slice(s, e), b });
    };
  for (const [re, name] of BOOKRES) for (const m of t.matchAll(re)) put(m, name(m));
  for (const m of t.matchAll(TITLERE)) {
    const whole = m[0].length > m[1].length + 4 || /^[Tt]he /.test(m[0]);
    // a bare title needs “The”, a chapter, or to stand first, or it is only a phrase
    if (whole || m.index === 0 || NOTHE.test(m[1])) put(m, (NOTHE.test(m[1]) ? '' : 'The ') + m[1]);
  }
  return out.sort((a, b) => a.s - b.s);
}
