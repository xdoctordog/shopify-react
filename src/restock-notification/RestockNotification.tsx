
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

type ActionState =
  | { status: "idle" }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

type RestockNotificationProps = {
  productId: string;
  productTitle: string;
  variantId: string;
  onSubscribe: (input: {
    email: string;
    productId: string;
    productTitle: string;
    variantId: string;
  }) => Promise<void>;
};

const initialState: ActionState = { status: "idle" };

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending}>
      {pending ? "Submitting…" : "Notify me when available"}
    </button>
  );
}

export default function RestockNotification({
  productId,
  productTitle,
  variantId,
  onSubscribe,
}: RestockNotificationProps) {
  const [state, formAction] = useActionState(
    async (_previousState: ActionState, formData: FormData): Promise<ActionState> => {
      const emailValue = formData.get("email");
      const submittedVariantId = formData.get("variantId");
      const submittedProductId = formData.get("productId");

      if (
        typeof emailValue !== "string" ||
        !emailValue.trim() ||
        typeof submittedVariantId !== "string" ||
        !submittedVariantId ||
        typeof submittedProductId !== "string" ||
        !submittedProductId
      ) {
        return {
          status: "error",
          message: "Please enter a valid email address.",
        };
      }

      try {
        await onSubscribe({
          email: emailValue.trim(),
          productId: submittedProductId,
          productTitle,
          variantId: submittedVariantId,
        });

        return {
          status: "success",
          message: "We'll notify you when this item is available.",
        };
      } catch {
        return {
          status: "error",
          message: "We couldn't submit your request. Please try again.",
        };
      }
    },
    initialState,
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="variantId" value={variantId} />

      <label htmlFor="restock-email">Email address</label>
      <input
        id="restock-email"
        name="email"
        type="email"
        autoComplete="email"
        required
      />

      <SubmitButton />

      {state.status !== "idle" && (
        <p role={state.status === "error" ? "alert" : "status"}>
          {state.message}
        </p>
      )}
    </form>
  );
}
