# Group study

**Review > Group study** plans about an hour on one message: pray over a verse or two, take the study questions one by one, then
finish the answers. Choose 45, 60 or 90 minutes. The clock keeps going while you look something up.

Answers you write there are the same ones as in Questions. **Add to our answer** puts a point, note or verse into the answer. You
can also select words and press Quote.

**Check our answer** compares the answer with what a full one touches. It compares words, so it can miss something you said another
way. Tick the box yourself when that happens.

## Without a guide

The app makes a plan from your study questions, the outline and your notes. If a question quotes a point, or names one such as
II.A.3, the plan starts there. If a message has no questions yet, it follows the main points.

## With a guide

You can write your own plan. Save it as `guide.json` beside the training's `outline.json`, in
`~/Library/Application Support/Message Notes/` or its `Trainings` folder, and open the app again. Only `n`, `stops` and `q` are
needed.

```json
{
  "v": 1,
  "messages": [
    {
      "n": 1,
      "aim": "See that abiding is enjoyable.",
      "pray": [{ "r": "John 15:4", "p": "Abide in me", "w": "Turn it into a prayer." }],
      "stops": [
        {
          "q": "How does a branch live?",
          "min": 20,
          "read": "I, I.A",
          "ids": ["1.I", "1.I.A"],
          "verses": [{ "r": "John 15:5", "p": "I am the vine", "w": "Where the life comes from." }],
          "ask": ["When did you last enjoy this?"],
          "hard": ["Start with what the branch does not have to do."],
          "cover": ["Already joined", "Fruit comes by itself"],
          "also": [{ "id": "1.I.A", "r": "John 15:5", "any": ["joined", "no effort+abide"] }],
          "lead": [{ "t": "Can someone connect the vine with our daily life?", "id": "1.I" }],
          "say": { "one": "It stays joined.", "pts": [{ "t": "He is the vine.", "r": "John 15:5", "more": "The life comes from Him." }] }
        }
      ],
      "close": "Each person thanks Him for one thing.",
      "cut": "point III"
    }
  ]
}
```

- `r` is the verse, `p` the words to mark in it, and `w` why it is there. The verse itself comes from your outline.
- `ids` are the outline points to read. `read` is how to say them.
- `also` goes with `cover`, in the same order: the point and verse for each item, and other ways to say it. `+` means both words
  are needed.
- `lead` are more questions to ask the group. `say` is a suggested version to speak in about a minute: one sentence, points with a
  verse and `more` to say after each, and an `end`.
- If `q` is close to one of your study questions, its answer appears there. If you add several questions the guide doesn't have,
  yours come first and use the closest help in the guide.
- Minutes for the questions should add up to 40. Praying and closing take ten each.
