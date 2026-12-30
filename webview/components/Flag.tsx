import { useEditorState } from "@webview/lib/store";

/** The flag of a locale, when flags are on. */
export const Flag = ({ locale }: { locale: string }) => {
  const { config } = useEditorState();
  const flag = config.flags[config.locales.indexOf(locale)];
  if (!config.showFlags || !flag) return null;

  return (
    <img
      className="size-4.5 shrink-0"
      src={`${config.extensionRoot}/res/flags/${flag}.svg`}
      alt=""
    />
  );
};
