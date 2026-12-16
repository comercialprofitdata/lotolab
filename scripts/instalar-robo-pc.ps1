# Instala o robo de resultados do LotoLab no Agendador de Tarefas do Windows.
#
# A tarefa roda como o usuario atual, so quando ele esta conectado, sem abrir janela:
#   - a cada 30 minutos, das 7h a meia-noite;
#   - 2 minutos depois de entrar no Windows (pega o sorteio da noite se o PC estava desligado).
# Se o PC estava desligado no horario, roda assim que for possivel.
#
#   powershell -ExecutionPolicy Bypass -File scripts\instalar-robo-pc.ps1           instala ou atualiza
#   powershell -ExecutionPolicy Bypass -File scripts\instalar-robo-pc.ps1 -Remover  remove a tarefa
#
# Arquivo so com caracteres ASCII de proposito: o PowerShell 5.1 le .ps1 sem BOM como ANSI.
param([switch]$Remover)
$ErrorActionPreference = 'Stop'
$nome = 'LotoLab - robo de resultados'

if ($Remover) {
  Unregister-ScheduledTask -TaskName $nome -Confirm:$false
  Write-Output "Tarefa removida: $nome"
  return
}

$raiz = Split-Path -Parent $PSScriptRoot
$robo = Join-Path $PSScriptRoot 'robo-resultados.mjs'
$pasta = Join-Path $raiz '.robo'
New-Item -ItemType Directory -Force -Path $pasta | Out-Null
$node = (Get-Command node -ErrorAction Stop).Source

# O wscript abre o node escondido (o PowerShell com -WindowStyle Hidden ainda pisca a janela).
# O .vbs fica em ANSI, que e o que o wscript le; o caminho do projeto tem acento.
$vbs = Join-Path $pasta 'robo.vbs'
$linha = 'CreateObject("WScript.Shell").Run """' + $node + '"" ""' + $robo + '""", 0, False'
@("' Roda o robo de resultados do LotoLab sem abrir janela. Criado por scripts\instalar-robo-pc.ps1.", $linha) |
  Out-File -FilePath $vbs -Encoding Default

$usuario = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$acao = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('"' + $vbs + '"') -WorkingDirectory $raiz
$diario = New-ScheduledTaskTrigger -Daily -At '07:00'
$diario.Repetition = (New-ScheduledTaskTrigger -Once -At '07:00' -RepetitionInterval (New-TimeSpan -Minutes 30) -RepetitionDuration (New-TimeSpan -Hours 17)).Repetition
$entrada = New-ScheduledTaskTrigger -AtLogOn -User $usuario
$entrada.Delay = 'PT2M'
$config = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -MultipleInstances IgnoreNew
$quem = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited
$descricao = 'Busca os resultados oficiais na CAIXA e publica no site loterias.pd.dev.br. Registro em .robo\robo.log. Remover: scripts\instalar-robo-pc.ps1 -Remover'

try {
  Register-ScheduledTask -TaskName $nome -Action $acao -Trigger @($diario, $entrada) -Settings $config -Principal $quem -Description $descricao -Force | Out-Null
  Write-Output "Tarefa instalada: $nome (a cada 30 min das 7h a meia-noite, e ao entrar no Windows)"
} catch {
  # Sem permissao para o gatilho de entrada no Windows: fica so o horario fixo.
  Register-ScheduledTask -TaskName $nome -Action $acao -Trigger @($diario) -Settings $config -Principal $quem -Description $descricao -Force | Out-Null
  Write-Output "Tarefa instalada: $nome (a cada 30 min das 7h a meia-noite; sem o gatilho de entrada: $($_.Exception.Message))"
}
