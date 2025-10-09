import { getServerSession } from "next-auth/next";

export default async function TestNextAuthPage() {
  const session = await getServerSession();
  
  return (
    <div style={{ padding: '40px', fontFamily: 'monospace' }}>
      <h1>NextAuth Session Test</h1>
      <h2>Session Data:</h2>
      <pre style={{ background: '#f5f5f5', padding: '20px', borderRadius: '8px' }}>
        {JSON.stringify(session, null, 2)}
      </pre>
      
      <h2>Addresses Count:</h2>
      <p style={{ fontSize: '24px', fontWeight: 'bold' }}>
        {session?.user?.addresses?.length || 0} addresses found
      </p>
      
      <h2>Is Logged In:</h2>
      <p style={{ fontSize: '24px' }}>
        {session ? '✅ Yes' : '❌ No'}
      </p>
    </div>
  );
}
