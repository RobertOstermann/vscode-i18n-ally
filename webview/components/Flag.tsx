import { useEditorState } from "@webview/lib/store";

/** The flag and the name of a locale. */
export const Flag = ({ locale }: { locale: string }) => {
  const { config } = useEditorState();
  const flag = config.flags[config.locales.indexOf(locale)];

  return (
    <div className="w-9 shrink-0 text-center" title={locale}>
      {config.showFlags && flag && (
        <img
          className="mx-auto size-4.5"
          src={`${config.extensionRoot}/res/flags/${flag}.svg`}
          alt=""
        />
      )}
      <div className="truncate font-mono text-[0.7em] leading-tight opacity-60">
        {locale}
      </div>
    </div>
  );
};
