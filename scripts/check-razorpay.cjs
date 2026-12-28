require('dotenv/config')

async function checkOrders() {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret, RAZORPAY_WEBHOOK_SECRET: hook } = process.env
  if (!id?.startsWith('rzp_test_') || !secret || !hook) {
    console.error('Set the Test Mode key pair and webhook secret before checking checkout.')
    return false
  }
  const response = await fetch('https://api.razorpay.com/v1/orders?count=1', {
    headers: { Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64') },
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  })
  const data = await response.json().catch(() => null)
  if (response.ok && data?.entity === 'collection' && Array.isArray(data.items)) {
    console.log('Razorpay Test Mode Orders API read succeeded. No order created.')
    return true
  }
  console.error('Razorpay Orders check failed with HTTP', response.status)
  if (response.status === 400 && data?.error?.description === 'Access Denied') {
    console.error('Access Denied. Ask Razorpay Support to check Test Mode outbound IP restrictions.')
  } else if (response.status === 401) {
    console.error('Check that both Test Mode credentials belong to the same active key pair.')
  } else {
    console.error('Check Razorpay service status and account permissions.')
  }
  return false
}

checkOrders().then(
  (ok) => { if (!ok) process.exitCode = 1 },
  () => {
    console.error('Could not reach Razorpay. Check outbound HTTPS and DNS from this service.')
    process.exitCode = 1
  },
)
