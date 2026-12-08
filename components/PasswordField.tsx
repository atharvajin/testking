"use client";
import { useState, type ComponentProps } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";

export default function PasswordField({ label = "Password", description, id, ...props }: Omit<ComponentProps<typeof InputGroupInput>, "type" | "id"> & {
  id: string; label?: string; description?: string;
}) {
  const [visible, setVisible] = useState(false);
  return <Field data-invalid={props["aria-invalid"] || undefined} data-disabled={props.disabled || undefined}>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <InputGroup>
      <InputGroupInput {...props} id={id} type={visible ? "text" : "password"} aria-describedby={description ? `${id}-hint` : props["aria-describedby"]}/>
      <InputGroupAddon align="inline-end">
        <InputGroupButton size="icon-sm" aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible(!visible)} disabled={props.disabled}>
          {visible ? <EyeOffIcon aria-hidden="true"/> : <EyeIcon aria-hidden="true"/>}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
    {description && <FieldDescription id={`${id}-hint`}>{description}</FieldDescription>}
  </Field>;
}
