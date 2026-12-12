# Two-part annotation package

The [study page](https://ai.math.uw.edu/blog/metaharness-review/) has a single password prompt. Earlier assignment links now open the same page. Keep earlier exports separate.

## Reviewing a pair

Unlock the study and choose your name. The saved answers for each name are separate in this browser. Anyone with access to the same browser profile and shared password can open them. Work independently. When you finish, export your responses and select **Lock**.

1. **Rubrics** shows a short printed excerpt or a pair of excerpts. Answer only from what you see. If more context is needed, choose **Cannot tell**. **Skip** leaves a question open. Press 1–5 for a choice, S to skip, or Ctrl/Command Z to undo. The progress count opens the list of questions. Both **Original wording** and **All rubrics** show the source wording.
2. **Linearity** asks about one proposed result or link with a short quotation. Select **Yes**, **No** or **Insufficient context**. The answers remain provisional. These checks are optional unless assigned. The automatic measures have already been computed.

In 10.2, **Proof** indicates a visibly complete proof and **Proof excerpt** indicates a passage. **Compare proof passages** provides an optional paired judgment. Only an explicit choice records a preference. In 10.3, each question concerns one of the seven comprehension facets. The reader asks a question only where both papers have relevant short samples. Keep excerpt judgments distinct from judgments about a whole paper. Sentence checks in the menu are optional calibration tasks.

The short questions, answer buttons and selected examples are study procedures. The response file retains earlier work separately. The new short answers are bound to the exact list of questions and excerpts.

**Export** downloads the current JSON including partial work. Keep the newest file and return it privately. Import it to resume on another device. The study never sends ratings automatically.

## Selecting criteria

On the name screen choose **Select rubric items to remove**. Mark the entries you want to exclude, then choose **Apply to this browser**. To use the same selection on other devices, save the selection JSON and load it there before choosing a name. Selections have separate saved work. Use the full list unless the coordinator specifies a selection.

## Local package check

The independent offline test runs the same package writer and archive decoder used by the site. It uses a one-time test password in memory, checks each page against its digest and verifies the reconstructed ZIP. It writes no deployment files.

~~~sh
node scripts/check-annotation-archive.mjs /path/to/MetaHarness-Review.zip
~~~

Use only the prepared participant ZIP with this gate. Keep the coordinator key, research data, responses and editor outside the site. The archive contains one entry page and its reading images. The site's existing links for the December 11 study belong to that earlier release.
