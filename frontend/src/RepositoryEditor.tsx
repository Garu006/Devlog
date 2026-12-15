import type { ComponentProps } from "react";
import AnimatedDisclosure from "./components/AnimatedDisclosure";
import RepositoryForm from "./RepositoryForm";
import styles from "./RepositoryEditor.module.css";

type Props = ComponentProps<typeof RepositoryForm>;

export default function RepositoryEditor({ onSaved, ...props }: Props) {
  return (
    <AnimatedDisclosure
      className={styles.editor}
      panelClassName={styles.panel}
      label="Editar enlace" 
    >
      {(close) => (
        <div className={styles.body}>
          <RepositoryForm
            {...props}
            onSaved={(projectId, githubUrl) => {
              onSaved(projectId, githubUrl);
              close();
            }}
          />
        </div>
      )}
    </AnimatedDisclosure>
  );
}

