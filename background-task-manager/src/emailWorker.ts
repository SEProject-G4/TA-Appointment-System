import { Worker, type WorkerOptions } from "bullmq";
import type { SendMailOptions } from "nodemailer";
import * as EmailTemplates from "./emails";

const templates: Record<string, Function> = {
  MODULE_NOTIFYING: EmailTemplates.getModuleNotifyingEmail,
  ADVERTISING_ONE_MODULE: EmailTemplates.getOneModuleAdvertisingEmail,
  ADVERTISING_MODULES: EmailTemplates.getModulesAdvertisingEmail,
  MODULES_READY_FOR_APPROVAL: EmailTemplates.getModulesReadyForApprovalEmail,
  APPROVE_TA_REQUESTS: EmailTemplates.getApproveTARequestsForModuleEmail,
  PROVIDE_DETAILS_FOR_APPOINTMENT:
    EmailTemplates.getProvideNecessaryDetailsForAppointmentEmail,
  TAS_READY_FOR_APPOINTMENT: EmailTemplates.getTAsReadyForAppointmentEmail,
};

export function createEmailWorker(
  options: WorkerOptions,
  senderAddress: string | undefined,
  sendMail: (message: SendMailOptions) => Promise<unknown>
): Worker {
  return new Worker(
    "email-queue",
    async (job) => {
      const { from, recipients, params } = job.data;
      const templateId = job.name;
      console.log(`Processing ${templateId} for ${recipients.join(", ")}...`);

      const renderTemplate = templates[templateId];
      if (!renderTemplate) throw new Error(`Template ${templateId} not found`);

      const { subject, html } = renderTemplate(params);
      await sendMail({
        from: `"${from}" <${senderAddress}>`,
        to: recipients,
        subject,
        html,
      });

      console.log(`Email ${templateId} sent to ${recipients.join(", ")}`);
    },
    options
  );
}
