"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { uploadContactsFile } from "@/app/actions/contacts";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { ACCEPTED_FILES, ACCEPTED_SUMMARY, MAX_FILE_BYTES, formatBytes, uploadProblem } from "@/config/files";
import { useFormAction } from "@/lib/use-form-action";

/** Pick a file and upload it. Checks the type and size before sending anything. */
export function UploadContactsForm({ athleteId }: { athleteId?: string }) {
  const { state, onSubmit, pending } = useFormAction(uploadContactsFile);
  const [localError, setLocalError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);

  // Clear the picker after a successful upload.
  useEffect(() => {
    if (state.success) form.current?.reset();
  }, [state]);

  function submit(event: FormEvent<HTMLFormElement>) {
    const file = (event.currentTarget.elements.namedItem("file") as HTMLInputElement | null)?.files?.[0];
    const problem = file ? uploadProblem(file.name, file.size) : "Choose a file to upload.";
    if (problem) {
      event.preventDefault();
      setLocalError(problem);
      return;
    }
    setLocalError(null);
    onSubmit(event);
  }

  const error = localError ?? state.fieldErrors?.file;
  return (
    <form ref={form} onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
      {athleteId ? <input type="hidden" name="athleteId" value={athleteId} /> : null}
      <Field label="File" htmlFor="contacts-file" error={error ?? undefined} hint={`${ACCEPTED_SUMMARY} · up to ${formatBytes(MAX_FILE_BYTES)}.`} className="sm:flex-1">
        <input
          id="contacts-file"
          name="file"
          type="file"
          accept={ACCEPTED_FILES}
          onChange={() => setLocalError(null)}
          className="block w-full rounded-lg border border-line-strong bg-surface-2 text-sm text-ink-2 file:mr-3 file:h-10 file:cursor-pointer file:border-0 file:border-r file:border-line-strong file:bg-surface-3 file:px-4 file:text-sm file:font-medium file:text-ink hover:file:bg-surface-2"
        />
      </Field>
      <div className="sm:pt-[1.625rem]">
        <SubmitButton pending={pending} pendingLabel="Uploading…" className="w-full sm:w-auto">
          Upload
        </SubmitButton>
      </div>
      {!error && (state.success || state.error) ? <FormMessage state={state} /> : null}
    </form>
  );
}
