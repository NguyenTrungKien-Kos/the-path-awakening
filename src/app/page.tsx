import { Suspense } from "react";
import { redirect } from "next/navigation";
import { TitleAuthScreen } from "@/components/title/title-auth-screen";
import { getSession } from "@/lib/dal";
import { resolvePostAuthRedirect } from "@/lib/validations/auth";

async function HomeAuthGate() {
  let session: Awaited<ReturnType<typeof getSession>> = null;
  try {
    session = await getSession();
  } catch {
    session = null;
  }

  if (session?.user) {
    redirect(resolvePostAuthRedirect(session.user.role));
  }

  return <TitleAuthScreen mode="login" />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<TitleAuthScreen mode="login" />}>
      <HomeAuthGate />
    </Suspense>
  );
}
