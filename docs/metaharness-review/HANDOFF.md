# Two-part annotation package

The [study page](https://ai.math.uw.edu/blog/metaharness-review/) has a single password prompt. Earlier assignment links now open the same page. Keep earlier exports separate.

## Reviewing a pair

Unlock the study and choose your name to start or resume. Select a pair from the menu above the paper. To change names, use **Choose reviewer**. To finish on a shared device, export your responses and select **Lock**. Anyone with access to the same browser profile and shared password can open saved work under any of the names. A and B describe the order on your screen. Record any paper you recognize. Read independently, refer to the printed mathematics and keep responses private.

1. **Rubrics** presents the selected criteria from the November report. For 10.2, locate the two proofs. For 10.3, use the whole papers. Give a reason for each comparison. Add observations to the paper and page where you found them. Only complete the items in your assignment.
2. **Linearity** opens the December dependency graph. Read **December rules** for the exact definitions. A result points to a result that uses it. Check the first-pass nodes and edges against the pages, remove errors and add omissions. A quote for an added edge has at most 12 words. Use **Check graph** to record remaining questions. Sign off only after a complete reading.

**Export** downloads the current JSON including partial work. Keep the newest file and return it privately. Import it to resume on another device. The study never sends ratings automatically.

## Selecting criteria

On the name screen choose **Select rubric items to remove**. Mark the entries you want to exclude, then choose **Apply to this browser**. To use the same selection on other devices, save the selection JSON and load it there before choosing a name. Selections have separate saved work. Use the full list unless the coordinator specifies a selection.

## Local package check

The independent offline test runs the same package writer and archive decoder used by the site. It uses a one-time test password in memory, checks each page against its digest and verifies the reconstructed ZIP. It writes no deployment files.

~~~sh
node scripts/check-annotation-archive.mjs /path/to/MetaHarness-Review.zip
~~~

Use only the prepared participant ZIP with this gate. Keep the coordinator key, research data, responses and editor outside the site. The archive contains one entry page and its reading images. The site's existing links for the December 11 study belong to that earlier release.
