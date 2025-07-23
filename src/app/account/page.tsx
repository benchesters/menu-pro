
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '@/lib/session';
import { getRestaurantHeaderData } from '@/lib/data';
import { CustomerAccountPage } from '@/components/account/CustomerAccountPage';
import { redirect } from 'next/navigation';

export default async function AccountPage() {
    const session = await getIronSession<SessionData>(cookies(), sessionOptions);

    if (!session.isLoggedIn) {
        redirect('/login');
    }
    
    // A placeholder restaurant is needed for the TopBar component.
    // In a real scenario, you might fetch this based on the user's last order or a default.
    const restaurant = await getRestaurantHeaderData(99999);

    if (!restaurant) {
        return (
            <div className="flex items-center justify-center h-screen">
                <div className="text-center">
                    <h1 className="text-2xl font-bold">Error</h1>
                    <p className="text-muted-foreground">Could not load required restaurant data for the header.</p>
                </div>
            </div>
        );
    }

  return (
    <CustomerAccountPage 
        session={JSON.parse(JSON.stringify(session))} 
        restaurant={JSON.parse(JSON.stringify(restaurant))}
    />
  );
}
