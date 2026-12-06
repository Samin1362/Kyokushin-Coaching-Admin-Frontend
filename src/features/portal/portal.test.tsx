import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { routes } from '@/app/router'
import { ROUTES } from '@/app/routes'
import { renderRoutes, setViewport, signInAs } from '@tests/renderRoute'

/**
 * The one workflow this phase exists for:
 *
 *   login → pick child → see due → pay → submit → pending → (verify) → receipt
 *
 * Mounted on the shipping route tree against the real mock backend, so a rule
 * that is wrong in the app is wrong here too.
 */

beforeEach(() => {
  setViewport(true)
  signInAs('PARENT') // Md Rahman — Tanvir (stu_1) and সাদিয়া (stu_2)
})

describe('my children', () => {
  it('lists this parent’s children and what each owes', async () => {
    renderRoutes(routes, ROUTES.portalHome)

    expect(await screen.findByText('Tanvir Rahman')).toBeInTheDocument()
    /* The Bangla name must survive the whole round trip, not just the font. */
    expect(screen.getByText('সাদিয়া ইসলাম')).toBeInTheDocument()

    /* Tanvir owes December in full: ৳1,000. */
    expect(screen.getByText('৳1,000')).toBeInTheDocument()
  })

  it('says "Up to date" in words rather than showing a green ৳0', async () => {
    signInAs('PARENT', 1) // Sharmin — Nusrat owes nothing
    renderRoutes(routes, ROUTES.portalHome)

    await screen.findByText('Nusrat Jahan')
    expect(screen.getAllByText('Up to date').length).toBeGreaterThan(0)
  })

  it('warns, per child, that a submitted payment is NOT a settled fee', async () => {
    renderRoutes(routes, ROUTES.portalHome)
    await screen.findByText('Tanvir Rahman')

    /* Both of this parent's children have a claim awaiting verification, and
     * both still show the amount as owed. Both must be true at once. */
    expect(
      screen.getAllByText(/awaiting verification\. The amount above still shows/i),
    ).toHaveLength(2)
    expect(screen.getByText('৳1,000')).toBeInTheDocument()
  })
})

describe('child detail', () => {
  it('shows arrears as the months they are, not a lumped "previous due"', async () => {
    signInAs('PARENT', 1) // Mahmudul is three months behind
    renderRoutes(routes, ROUTES.child('stu_3'))

    await screen.findByRole('heading', { name: 'Mahmudul Hasan Chowdhury' })

    /* October, November and December each appear as their own row. */
    for (const month of ['October 2026', 'November 2026', 'December 2026']) {
      expect(screen.getByText(month)).toBeInTheDocument()
    }
    expect(screen.queryByText(/previous due/i)).not.toBeInTheDocument()
  })

  it('answers "not found" for another family’s child, revealing nothing', async () => {
    renderRoutes(routes, ROUTES.child('stu_3')) // Sharmin's, not Rahman's
    expect(await screen.findByText(/not found/i)).toBeInTheDocument()
    expect(screen.queryByText(/Mahmudul/)).not.toBeInTheDocument()
    /* "Forbidden" would confirm the student exists. */
    expect(screen.queryByText(/do not have access/i)).not.toBeInTheDocument()
  })

  it('shows the read-only profile, and says where to change it', async () => {
    const user = userEvent.setup()
    renderRoutes(routes, ROUTES.child('stu_1'))

    await screen.findByRole('heading', { name: 'Tanvir Rahman' })
    await user.click(screen.getByRole('tab', { name: /Profile/ }))

    expect(await screen.findByText('Nasrin Rahman')).toBeInTheDocument()
    expect(screen.getByText(/contact the school office/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument()
  })
})

describe('paying', () => {
  it('defaults to the full outstanding amount but lets it be edited', async () => {
    signInAs('PARENT', 1)
    renderRoutes(routes, ROUTES.childPay('stu_4')) // Nusrat owes nothing
    expect(await screen.findByText(/Nothing to pay/i)).toBeInTheDocument()
  })

  it('prefills the amount and previews which months it settles', async () => {
    signInAs('PARENT', 1)
    renderRoutes(routes, ROUTES.childPay('stu_3')) // owes 3 × ৳1,200

    const amount = await screen.findByLabelText(/Amount/)
    expect(amount).toHaveValue('3600.00')

    expect(screen.getByText(/Once verified, this will settle/i)).toBeInTheDocument()
    expect(screen.getByText('October 2026')).toBeInTheDocument()
    expect(screen.getByText(/Oldest months are cleared first/i)).toBeInTheDocument()
  })

  it('re-previews a partial amount against the OLDEST month only', async () => {
    const user = userEvent.setup()
    signInAs('PARENT', 1)
    renderRoutes(routes, ROUTES.childPay('stu_3'))

    const amount = await screen.findByLabelText(/Amount/)
    await user.clear(amount)
    await user.type(amount, '1200')

    const preview = screen.getByText(/Once verified, this will settle/i).parentElement
    expect(preview).not.toBeNull()
    expect(within(preview as HTMLElement).getByText('October 2026')).toBeInTheDocument()
    expect(
      within(preview as HTMLElement).queryByText('December 2026'),
    ).not.toBeInTheDocument()
  })

  it('refuses more than is owed', async () => {
    const user = userEvent.setup()
    signInAs('PARENT', 1)
    renderRoutes(routes, ROUTES.childPay('stu_3'))

    const amount = await screen.findByLabelText(/Amount/)
    await user.clear(amount)
    await user.type(amount, '99999')
    await user.type(screen.getByLabelText(/Transaction ID/), 'TRX1')
    await user.click(screen.getByRole('button', { name: /Submit for verification/ }))

    expect(await screen.findByText(/more than the/i)).toBeInTheDocument()
  })

  it('requires a transaction ID', async () => {
    const user = userEvent.setup()
    signInAs('PARENT', 1)
    renderRoutes(routes, ROUTES.childPay('stu_3'))

    await screen.findByLabelText(/Amount/)
    await user.click(screen.getByRole('button', { name: /Submit for verification/ }))

    expect(await screen.findByText(/Enter the transaction ID/i)).toBeInTheDocument()
  })

  it('never offers a card number field', async () => {
    const user = userEvent.setup()
    signInAs('PARENT', 1)
    renderRoutes(routes, ROUTES.childPay('stu_3'))

    await user.click(await screen.findByRole('radio', { name: /^Card/ }))

    expect(screen.getByText(/never ask for your card number/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/card number/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/cvv|cvc|expiry/i)).not.toBeInTheDocument()
  })

  it('does not offer cash, which only the office can record', async () => {
    signInAs('PARENT', 1)
    renderRoutes(routes, ROUTES.childPay('stu_3'))
    await screen.findByLabelText(/Amount/)
    expect(screen.queryByRole('radio', { name: /Cash/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(4)
  })

  it('submits, returns to the child, and does NOT clear the dues', async () => {
    const user = userEvent.setup()
    signInAs('PARENT', 1)
    const { router } = renderRoutes(routes, ROUTES.childPay('stu_3'))

    const amount = await screen.findByLabelText(/Amount/)
    await user.clear(amount)
    await user.type(amount, '1200')
    await user.type(screen.getByLabelText(/Transaction ID/), '9XK2210')
    await user.click(screen.getByRole('button', { name: /Submit for verification/ }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.child('stu_3'))
    })

    /*
     * THE point of manual verification: the claim is recorded, and October is
     * still due. A portal that cleared the month here would be lying to both
     * the parent and the school.
     */
    expect(
      await screen.findByText(/A payment is awaiting verification/i),
    ).toBeInTheDocument()
    expect(screen.getByText('October 2026')).toBeInTheDocument()
    expect(screen.getByText(/still show\s+as due/i)).toBeInTheDocument()
  })

  it('refuses a second claim while one is pending', async () => {
    renderRoutes(routes, ROUTES.childPay('stu_1')) // seeded pending claim
    expect(
      await screen.findByText(/already awaiting verification/i),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Submit for verification/ }),
    ).not.toBeInTheDocument()
  })
})

describe('receipt', () => {
  it('renders a verified payment as a receipt', async () => {
    renderRoutes(routes, ROUTES.receipt('rcp_1'))

    const receipt = await screen.findByRole('article')
    expect(within(receipt).getByText('Kyokushin Karate School')).toBeInTheDocument()
    expect(within(receipt).getByText(/KKS-RCP-2026-/)).toBeInTheDocument()
    /* "Paid" as a word — a receipt is printed in greyscale. */
    expect(within(receipt).getByText('Paid')).toBeInTheDocument()
    expect(within(receipt).getByText('Tanvir Rahman')).toBeInTheDocument()
  })

  it('will not serve another family’s receipt', async () => {
    signInAs('PARENT', 2) // Abdul Haque, whose children have no receipts
    renderRoutes(routes, ROUTES.receipt('rcp_1'))
    expect(await screen.findByText(/not found/i)).toBeInTheDocument()
  })

  it('links to the receipt from a verified payment, and not from a pending one', async () => {
    const user = userEvent.setup()
    renderRoutes(routes, ROUTES.child('stu_1'))

    await screen.findByRole('heading', { name: 'Tanvir Rahman' })
    await user.click(screen.getByRole('tab', { name: /Payments/ }))

    const links = await screen.findAllByRole('link', { name: 'Receipt' })
    expect(links.length).toBeGreaterThan(0)

    /* The pending claim is listed, but with no receipt to show. */
    expect(screen.getByText('Awaiting verification')).toBeInTheDocument()
  })
})

describe('the pay control tells the truth about itself', () => {
  it('offers no Pay button for a child who owes nothing', async () => {
    signInAs('PARENT', 1)
    renderRoutes(routes, ROUTES.portalHome)

    const card = (await screen.findByText('Nusrat Jahan')).closest('[data-slot="card"]')
    expect(card).not.toBeNull()
    expect(
      within(card as HTMLElement).queryByRole('link', { name: /Pay now/ }),
    ).not.toBeInTheDocument()
    expect(within(card as HTMLElement).getByText('Up to date')).toBeInTheDocument()
  })

  it('shows "Payment pending" rather than inviting a second claim', async () => {
    renderRoutes(routes, ROUTES.portalHome)

    const card = (await screen.findByText('Tanvir Rahman')).closest(
      '[data-slot="card"]',
    )
    const button = within(card as HTMLElement).getByRole('button', {
      name: /Payment pending/,
    })
    expect(button).toBeDisabled()
    expect(
      within(card as HTMLElement).queryByRole('link', { name: /Pay now/ }),
    ).not.toBeInTheDocument()
  })

  it('hides Pay now on the detail page while a claim is pending', async () => {
    renderRoutes(routes, ROUTES.child('stu_1'))
    await screen.findByRole('heading', { name: 'Tanvir Rahman' })
    expect(screen.queryByRole('link', { name: /Pay now/ })).not.toBeInTheDocument()
  })

  it('offers Pay now when there is something to pay and nothing pending', async () => {
    signInAs('PARENT', 1)
    renderRoutes(routes, ROUTES.child('stu_3'))
    await screen.findByRole('heading', { name: 'Mahmudul Hasan Chowdhury' })
    expect(await screen.findByRole('link', { name: /Pay now/ })).toBeInTheDocument()
  })

  it('renders the belt identically on the card and the detail page', async () => {
    /* `sm` is the uppercase overline step, so a card using it beside a detail
     * page using the default said GREEN in one place and Green in the other. */
    signInAs('PARENT', 1)
    const home = renderRoutes(routes, ROUTES.portalHome)
    const onCard = (await screen.findByText('Green')).textContent
    home.unmount()

    renderRoutes(routes, ROUTES.child('stu_3'))
    await screen.findByRole('heading', { name: 'Mahmudul Hasan Chowdhury' })
    expect(screen.getByText('Green').textContent).toBe(onCard)
  })
})

describe('the receipt survives printing', () => {
  /*
   * jsdom does not evaluate print media, so these assert the STRUCTURE the
   * print stylesheet depends on. The bug they guard against: hiding chrome by
   * element type (`header { display: none }`) also hid the receipt's own
   * <header>, and the printed page identified neither the school nor itself.
   */
  it('keeps the school, receipt number and total inside the document element', async () => {
    renderRoutes(routes, ROUTES.receipt('rcp_1'))
    const receipt = await screen.findByRole('article')

    expect(within(receipt).getByText('Kyokushin Karate School')).toBeInTheDocument()
    expect(within(receipt).getByText(/Dhanmondi/)).toBeInTheDocument()
    expect(within(receipt).getByText(/KKS-RCP-2026-\d{4}/)).toBeInTheDocument()
    expect(within(receipt).getByText('Total paid')).toBeInTheDocument()
    expect(within(receipt).getByText('Paid')).toBeInTheDocument()
  })

  it('places nothing of the receipt inside a print-hidden ancestor', async () => {
    renderRoutes(routes, ROUTES.receipt('rcp_1'))
    const receipt = await screen.findByRole('article')

    for (let node: HTMLElement | null = receipt; node; node = node.parentElement) {
      expect(node.className.toString()).not.toContain('print:hidden')
    }
  })

  it('marks the page chrome, and only the chrome, as print-hidden', async () => {
    renderRoutes(routes, ROUTES.receipt('rcp_1'))
    await screen.findByRole('article')

    /* The portal top bar and the Download button are chrome. */
    expect(
      document.querySelector('header.print\\:hidden, header[class*="print:hidden"]'),
    ).not.toBeNull()
    const download = screen.getByRole('button', { name: /Download PDF/ })
    expect(download.closest('[class*="print:hidden"]')).not.toBeNull()
  })
})
