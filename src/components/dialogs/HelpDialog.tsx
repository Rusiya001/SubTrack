import { Modal } from '../ui/Modal'

type HelpDialogProps = { onClose: () => void }

export function HelpDialog({ onClose }: HelpDialogProps) {
  return (
    <Modal title="A little help, right here." onClose={onClose}>
      <div className="help-content">
        <p>
          SubTrack keeps your recurring payments in one place. Your workspace starts empty.
          Add your own payments, or choose Explore demo to try the example subscriptions.
        </p>
        <h3>Make it your own</h3>
        <p>
          Use <b>Add subscription</b> for a new payment. Select any subscription to update
          its amount, renewal date, or the number of people sharing it.
        </p>
        <h3>A more mindful monthly statement</h3>
        <p>
          Usage reminders are based on when you last marked a subscription as used.
          “I’m still using it” resets that reminder. Pausing excludes a payment from dashboard totals.
        </p>
        <h3>Keep track of paid bills</h3>
        <p>
          After paying a provider, choose <b>Mark as paid</b> under its next payment date.
          Confirm the bill to save a payment record and move the due date forward by one month or year.
          Open a subscription and choose <b>View payment history</b> to see earlier payments.
        </p>
        <h3>Your space, wherever you sign in</h3>
        <p>
          Your payments are saved to your account. Refresh the workspace to see changes made on another device.
          Demo changes are temporary and kept separate. If you have earlier payments stored in this browser,
          use the import prompt to bring them into your account.
          SubTrack doesn’t connect to your bank, collect
          money, or cancel subscriptions.
        </p>
      </div>
    </Modal>
  )
}
