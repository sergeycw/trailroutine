// The email with a code goes through Email Sending. False means that it did not go out; the reason is in the log
// without the address: the log keeps no personal data.
export async function sendCodeEmail(env, email, code) {
    try {
        await env.EMAIL.send({
            from: {email: env.EMAIL_FROM, name: 'trailroutine'},
            to: email,
            subject: 'Your trailroutine sign-in code',
            text: [
                `Your sign-in code: ${code}`,
                '',
                'Enter it at trailroutine.com. It works once and for 5 minutes.',
                'Do not give this code to anyone.',
                '',
                'If you did not ask for a code, ignore this email: without the code nobody can sign in.',
                '',
            ].join('\n'),
        });
        return true;
    } catch (error) {
        console.error(`code email not sent: ${error?.code ?? error?.name ?? 'unknown'}`);
        return false;
    }
}
