
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '@/lib/session';
import { getRestaurantData } from '@/lib/data';
import { redirect } from 'next/navigation';
import { CheckoutPage } from '@/components/checkout/CheckoutPage';

export default async function CheckoutRoute() {
    const session = await getIronSession<SessionData>(cookies(), sessionOptions);

    if (!session.isLoggedIn || session.role !== 'customer') {
        redirect('/');
    }
    
    // The actual restaurant data will be fetched on the client based on the cart.
    // However, if the user has a restaurantId, we can fetch it for a better initial render.
    let restaurantForHeader = null;
    if (session.restaurantId) {
        restaurantForHeader = await getRestaurantData(session.restaurantId, { includeMenu: false, includeChoiceGroups: false });
    }

    if (!restaurantForHeader) {
        // This can happen if the customer just signed up and the session doesn't have the restaurant yet
        // or if the cart is empty. We will let the client-side handle fetching.
        // A better approach might be to redirect to a "choose a restaurant" page if no cart exists.
        // For now, we provide a fallback object.
        restaurantForHeader = {
            id: session.restaurantId || 0,
            restaurant_name: 'Your Restaurant',
            menu: { menu_categories: [] },
            schedules: [],
        };
    }

  return (
    <CheckoutPage 
        session={JSON.parse(JSON.stringify(session))} 
        placeholderRestaurant={JSON.parse(JSON.stringify(restaurantForHeader))}
        address={session.address}
    />
  );
}
