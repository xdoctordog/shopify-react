
import { useActionState, useTransition, useId, useState } from "react";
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

function SubmitButton({ isPending }: { isPending: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={isPending}>
      {isPending ? "Submitting data ..." : "Notify me when available"}
    </button>
  );
}

export default function RestockNotification({
  productId,
  productTitle,
  variantId,
  onSubscribe,
}: RestockNotificationProps) {

  const emailId = useId();
  const [email, setEmail] = useState<string | undefined>();

  console.log('⚙️ [Restock] RestockNotification called');

  const [_isPending, startTransition] = useTransition();

  const [state, formAction, isPending] = useActionState(
    async (
      _previousState: ActionState,
      formData: FormData
    ): Promise<ActionState> => {

      console.log('⚙️ [Restock] actionFn called, _previousState:', _previousState);
      console.log('⚙️ [Restock] actionFn called, formData:', [...formData.entries()]);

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
        console.log('⚙️ Please enter a valid email address');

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

        setEmail("");

        return {
          status: "success",
          message: "We'll notify you when this item is available.",
        };
      } catch {

        console.log("⚙️ We couldn't submit your request. Please try again.");

        return {
          status: "error",
          message: "We couldn't submit your request. Please try again.",
        };
      }
    },
    initialState
  );

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();

          const formData = new FormData(e.currentTarget);
          console.log('⚙️ [Restock] manual submit', Object.fromEntries(formData));
          startTransition(() => {
            console.log('⚙️ [Restock] manual submit startTransition()');
            formAction(formData);
          });
        }}
      >
        <input type="hidden" name="variantId" value={variantId} />
        <input type="hidden" name="productId" value={productId} />

        <label htmlFor={emailId}>Email address</label>
        <input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <SubmitButton isPending={isPending}/>

        {state.status !== "idle" && (
          <p role={state.status === "error" ? "alert" : "status"}>
            {state.message}
          </p>
        )}
      </form>
      {isPending && <p>Sending ...</p>}
    </div>
  );
}
