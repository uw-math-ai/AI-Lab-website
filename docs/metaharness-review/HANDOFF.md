# Passage review

Open the [study](https://ai.math.uw.edu/blog/metaharness-review/), enter the shared password and select your name. The first passage opens immediately. The study shows all three readers the same 20 passages in different orders. Each passage has five questions. The questions follow the qualitative inputs for the November report, §4.2.

| Question | What to mark |
| --- | --- |
| Discourse level, W1 and W2 | Mark the metalevel spans that guide the reader. Confirm that the remaining text is object level. Displayed formulas count as object level. |
| Paragraph function, W5 | Choose intuition, example, both or neither for each paragraph. |
| Nominalization, W6 | Tap each noun that expresses an action or a quality. |
| Passive voice, W6 | Mark the auxiliary and participle together. |
| Hedge, W6 | Mark each word or phrase that qualifies a claim. |

Tap the first and last words of a phrase or drag across it with a mouse. Tap the same word twice for a one-word phrase. Tap a highlight to remove it. On a keyboard, use Tab to enter the passage, the arrow keys to move and Space to select. Use Undo or Control/Command Z to undo a mark.

**Help** explains the current question. **View printed page** opens the surrounding text. **Can’t tell** records uncertainty. **Flag question** records that the question does not make sense for this passage. Neither response supplies a negative answer. Open the passage number to revisit any question.

## Returning answers

The browser saves answers separately for each name. The password unlocks the study for everyone with access to the same browser profile. Select your name at the top to export your JSON file before changing devices. Import it on the new device. At the end, export the latest file and return it privately to the coordinator. There is no server submission.

The [previous review](https://ai.math.uw.edu/blog/metaharness-review/legacy.html) retains its own package and saved answers. Keep the two sets of exports separate.

## Release checks

Keep all source data, the sampling record, the coordinator files and reader responses outside this repository. The participant ZIP contains only study.json and its masked page images. Use a fresh output directory for a new package. Supply the password on standard input to both archive commands.

~~~sh
node --test scripts/test-passage-model.mjs
node scripts/package-private-review.mjs /private/review.zip /private/new-package
node scripts/check-passage-archive.mjs /private/review.zip /private/new-package
~~~

After verification, copy the new encrypted generation and its package.json to static/blog/metaharness-review/passages/. Check the site on a narrow screen and on a laptop. Test grades belong on a local test origin only.
