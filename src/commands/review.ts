import { commands, window } from "vscode";

import { Global } from "@/core/global";
import type {
  ReviewCommentWithMeta,
  TranslationCandidateWithMeta,
} from "@/core/types";
import { i18n } from "@/i18n";
import type { ExtensionModule } from "@/modules";
import { ReviewTranslationCandidates } from "@/views/items/reviewTranslationCandidates";

import { Commands } from "./commands";
import type { CommandOptions } from "./manipulations/common";

export const reviewModule: ExtensionModule = () => {
  return [
    commands.registerCommand(
      Commands.review_apply_translation,
      async (
        candidate: TranslationCandidateWithMeta | ReviewTranslationCandidates,
      ) => {
        if (candidate instanceof ReviewTranslationCandidates) {
          const { candidates } = candidate;
          const [first] = candidates;

          if (!first) return;

          if (candidates.length === 1) {
            // fallback to single item mode
            candidate = first;
          } else {
            const Yes = i18n.t("prompt.button_yes");

            if (
              Yes ===
              (await window.showInformationMessage(
                i18n.t(
                  "prompt.applying_translation_candidate_multiple",
                  candidates.length,
                ),
                { modal: true },
                Yes,
              ))
            )
              await Global.reviews.applyTranslationCandidates(candidates);

            return;
          }
        }
        // single item
        const Apply = i18n.t("prompt.button_apply");
        const Discard = i18n.t("prompt.button_discard");
        const EditApply = i18n.t("prompt.button_edit_end_apply");

        const result = await window.showInformationMessage(
          i18n.t(
            "prompt.applying_translation_candidate",
            candidate.keypath,
            candidate.text,
          ),
          { modal: true },
          Apply,
          EditApply,
          Discard,
        );

        if (result === EditApply) {
          const options: CommandOptions = {
            keypath: candidate.keypath,
            locale: candidate.locale,
            editing: "candidate",
          };
          await commands.executeCommand(Commands.open_in_editor, options);
        } else if (result === Apply)
          await Global.reviews.applyTranslationCandidate(
            candidate.keypath,
            candidate.locale,
          );
        else if (result === Discard)
          await Global.reviews.discardTranslationCandidate(
            candidate.keypath,
            candidate.locale,
          );
      },
    ),

    commands.registerCommand(
      Commands.review_apply_suggestion,
      async (comment: ReviewCommentWithMeta) => {
        const Apply = i18n.t("prompt.button_apply");

        const result = await window.showInformationMessage(
          i18n.t(
            "prompt.applying_suggestion",
            comment.keypath,
            comment.suggestion,
          ),
          { modal: true },
          Apply,
        );

        if (result === Apply)
          await Global.reviews.applySuggestion(
            comment.keypath,
            comment.locale,
            comment.id,
          );
      },
    ),
  ];
};
