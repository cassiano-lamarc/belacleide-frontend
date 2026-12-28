export function showBootstrapError(error: unknown) {
  console.error(error);
  const startup = document.getElementById('app-startup');
  if (startup) {
    startup.setAttribute('role', 'alert');
    startup.textContent =
      'Não foi possível iniciar a aplicação. Atualize a página para tentar novamente.';
  }
}
