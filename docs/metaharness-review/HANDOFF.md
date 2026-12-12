# Two-part annotation package

The [study page](https://ai.math.uw.edu/blog/metaharness-review/) has a single password prompt. Earlier assignment links now open the same page. Keep earlier exports separate.

## Reviewing the study

Unlock the study once and choose your own name. Saved answers are separate for each name in this browser. Anyone with the password using that browser profile can open the responses.

1. **Rubrics** opens a pass through all 90 items by default. The 172 questions cover local observations, inputs to automatic measures and checks on how a method applies to the available data. Each question records only the indicated observation. **Original wording** shows the source criterion. **Nearby lines** centers the printed page on the excerpt. **More examples** opens additional observations outside the main pass.
2. **Linearity** shows a proposed result or dependency and the text around it. Check whether the later result uses the proposed prerequisite in its statement or proof. Select either page number or **Printed lines** to see the typeset mathematics at the relevant line. The graph remains provisional until it is checked and signed off in Full graph.

Choose **Cannot tell** for insufficient evidence. Use **Skip** to leave the question open. **This rubric doesn’t make sense** flags the question on this particular example. It supplies no rating. Review flagged questions from the progress panel. In Linearity the flag list is per paper. Resolve flags before graph sign-off.

Use number keys to answer, **S** to skip a rubric question, **F** to flag it, and **Ctrl/Command Z** to undo. The progress count opens the full list. A reviewed rubric can contain flags or uncertain answers.

In 10.2 a “Proof” is a complete printed proof and a “Proof excerpt” is a passage. Only the paired question records a preference. In 10.3 each comparison addresses one of seven comprehension facets. Neither task establishes a preference between whole papers.

**Export** downloads your responses, including partial work, as JSON. Keep the newest file and return it privately. Import it to resume on another device. Older answers stay separate. The study never sends ratings automatically. Choose **Lock** when done.

## Selecting criteria

On the name screen choose **Select rubric items to remove**. Mark the entries you want to exclude, then choose **Apply to this browser**. To use the same selection on other devices, save the selection JSON and load it there before choosing a name. Selections have separate saved work. Use the full list unless the coordinator specifies a selection.

## Local package check

The independent offline test runs the same package writer and archive decoder used by the site. It uses a one-time test password in memory, checks each page against its digest and verifies the reconstructed ZIP. It writes no deployment files.

~~~sh
node scripts/check-annotation-archive.mjs /path/to/MetaHarness-Review.zip
~~~

Use only the prepared participant ZIP with this gate. Keep the coordinator key, research data, responses and editor outside the site. The archive contains one entry page and its reading images. The site's existing links for the December 11 study belong to that earlier release.
