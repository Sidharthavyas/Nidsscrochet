import Cart from '@/components/Cart';
import Navbar from '@/components/Navbar';
import Head from 'next/head';

export default function CartPage() {
  return (
    <>
      <Head>
        <title>Your Bag | Nidsscrochet</title>
        <meta name="description" content="Review your handmade crochet pieces, apply a coupon and continue to secure checkout." />
        <meta name="theme-color" content="#fffaf3" />
      </Head>
      <Navbar />
      <Cart />
    </>
  );
}
