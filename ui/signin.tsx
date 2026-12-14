// What the panel shows a browser not signed in here (decision 0036): the server's sentence, which names the command that
// prints a link to sign it in, and nothing of the interview.

export function SignIn({ said }: { said: string }) {
  return (
    <div class="signin" role="alert">
      <h1>Open the panel with a sign-in link</h1>
      <p>{said}</p>
    </div>
  );
}
